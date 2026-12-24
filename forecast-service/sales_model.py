from __future__ import annotations

import warnings

import numpy as np
import pandas as pd
from scipy.linalg import solve

SALES_MODEL_VERSION = "ridge-gbm-svr-1"
HORIZON = 14
MIN_ORIGINS = 180
MAX_ORIGINS = 935
FIRST_ORIGIN = 200
MIN_TRADING_DAY = 1000.0

_GROUPS = ("mon_thu", "fri", "sat", "sun", "special")
_RANGE = {
    "mon_thu": (0.79, 1.26),
    "fri": (0.86, 1.19),
    "sat": (0.91, 1.13),
    "sun": (0.82, 1.23),
    "special": (0.79, 1.29),
}


def _calendar(index: pd.DatetimeIndex, holidays: pd.Series) -> pd.DataFrame:
    names = holidays.reindex(index).fillna("")
    known = set(holidays.index[holidays.fillna("") != ""])
    day = pd.Timedelta(days=1)

    def shifted(offset: int) -> np.ndarray:
        return np.array([(d + offset * day) in known for d in index])

    frame = pd.DataFrame(index=index)
    dow = np.asarray(index.day_of_week)
    month, dom = np.asarray(index.month), np.asarray(index.day)
    hol = shifted(0)
    frame["hol"] = hol.astype(int)
    frame["eve"] = (shifted(1) & ~hol).astype(int)
    frame["after"] = (shifted(-1) & ~hol).astype(int)
    frame["lw_sat"] = ((dow == 5) & shifted(2)).astype(int)
    frame["lw_sun"] = ((dow == 6) & shifted(1)).astype(int)
    frame["good_fri"] = names.str.contains("Good Friday").astype(int)
    frame["easter_sat"] = names.str.contains("Easter Saturday|before Easter").astype(int)
    frame["easter_sun"] = (names == "Easter Sunday").astype(int)
    unusual = (frame.hol + frame.eve + frame.after + frame.lw_sat).to_numpy() > 0
    frame["normal"] = ~(unusual | ((month == 12) & (dom >= 15)) | ((month == 1) & (dom <= 8)))
    to_christmas = np.array([(pd.Timestamp(d.year, 12, 25) - d).days for d in index])
    frame["xmas"] = np.where((to_christmas >= 0) & (to_christmas <= 30), 30 - to_christmas, 0)
    frame["pre_xmas_wk"] = ((to_christmas > 0) & (to_christmas <= 8)).astype(int)
    frame["dec"] = ((month == 12) & (dom <= 24)).astype(int)
    frame["early_jan"] = ((month == 1) & (dom <= 14)).astype(int)
    angle = 2 * np.pi * np.asarray(index.day_of_year) / 365.25
    frame["s1"], frame["c1"] = np.sin(angle), np.cos(angle)
    frame["s2"], frame["c2"] = np.sin(2 * angle), np.cos(2 * angle)
    frame["dow"], frame["dom"], frame["month"] = dow, dom, month
    return frame


def build_panel(net: pd.Series, book: np.ndarray, holidays: pd.Series) -> pd.DataFrame:
    index = net.index
    calendar = _calendar(index, holidays)
    sales = net.to_numpy(dtype=float)
    dow = calendar["dow"].to_numpy()
    normal = calendar["normal"].to_numpy()
    settled = book[:, 0].astype(float)
    last = int(np.flatnonzero(~np.isnan(sales)).max())
    first = max(FIRST_ORIGIN, last + 1 - MAX_ORIGINS)
    rows = []
    for origin in range(first, last + 1):
        for lead in range(1, HORIZON + 1):
            target = origin + lead
            if target >= len(index):
                break
            past = np.arange(
                origin - ((dow[origin] - dow[target]) % 7), max(origin - 7 * 60, 0), -7
            )
            traded = past[~np.isnan(sales[past])]
            same = traded[normal[traded]]
            if len(same) < 8:
                continue
            recent = sales[same]
            weight = 0.5 ** (np.arange(len(same)) / 8)
            weight /= weight.sum()
            at_lead = book[same, lead].astype(float)
            booked = float(book[target, lead])
            year_ago = target - 364
            around = [year_ago - 7, year_ago, year_ago + 7]
            last_year = (
                np.nanmean(sales[around])
                if year_ago - 7 > 0 and not np.isnan(sales[around]).all()
                else np.nan
            )
            level_days = same - 364
            level_days = level_days[level_days > 0][:8]
            last_year_level = (
                np.nanmean(sales[level_days])
                if len(level_days) and not np.isnan(sales[level_days]).all()
                else np.nan
            )
            usual_final = float(weight @ settled[same])
            usual_book = float(weight @ at_lead)
            rows.append(
                (
                    origin, target, lead, sales[target], recent[0], recent[:4].mean(),
                    recent[:8].mean(), np.median(recent[:8]), float(weight @ recent), booked,
                    usual_final, usual_book, booked + usual_final - usual_book,
                    last_year, last_year_level,
                )
            )
    panel = pd.DataFrame(
        rows,
        columns=[
            "origin", "target", "h", "y", "l1", "m4", "m8", "med8", "ew", "cov", "fw",
            "book_typ", "exp_fin", "ly", "ly_lvl",
        ],
    )
    if panel.empty:
        return panel
    next_day = panel[panel.h == 1].set_index("target")
    versus_norm = (next_day.y / next_day.ew).where(normal[next_day.index])
    level = pd.DataFrame(
        {
            "lv7": versus_norm.rolling(7, min_periods=3).mean(),
            "lv14": versus_norm.rolling(14, min_periods=6).mean(),
            "lv28": versus_norm.rolling(28, min_periods=10).mean(),
        }
    ).ffill()
    panel = panel.merge(level, left_on="origin", right_index=True, how="left")
    panel = panel.join(calendar.reset_index(drop=True), on="target")
    return panel


def _day_type_base(panel: pd.DataFrame) -> tuple[np.ndarray, dict[str, np.ndarray]]:
    own = panel.ew.clip(lower=2000).to_numpy()
    by_dow = panel.assign(ew=own).groupby(["origin", "dow"]).ew.last().unstack()
    sunday = by_dow[6].reindex(panel.origin).to_numpy()
    friday = by_dow[4].reindex(panel.origin).to_numpy()
    weekday = (panel.dow < 4).to_numpy()
    december, dom = (panel.month == 12).to_numpy(), panel.dom.to_numpy()
    holiday = (panel.hol == 1).to_numpy() & weekday
    eve = (panel.eve == 1).to_numpy() & weekday
    late = december & (dom >= 27) & weekday & ~holiday & ~eve
    pre_christmas = december & (dom >= 15) & (dom <= 24) & weekday & ~holiday
    base = np.where(holiday, 0.2 * own + 0.8 * sunday, own)
    base = np.where(eve, np.maximum(own, 0.6 * friday), base)
    base = np.where(late, 0.5 * own + 0.5 * sunday, base)
    base = np.where(pre_christmas & ~eve, 0.7 * own + 0.3 * 0.8 * friday, base)
    return base, {
        "holwk": holiday, "evewk": eve, "xnywk": late, "prexwk": pre_christmas, "wk": weekday,
        "xny": december & (dom >= 27),
    }


def _features(panel: pd.DataFrame, base: np.ndarray, flags: dict[str, np.ndarray]) -> pd.DataFrame:
    own = panel.ew.clip(lower=2000)
    f = pd.DataFrame(index=panel.index)
    pace = (panel["cov"] + 10) / (panel.book_typ + 10)
    f["pace"] = np.log(pace.clip(0.1, 6))
    f["exp"] = (panel.exp_fin - panel.fw) / panel.fw.clip(lower=30)
    f["cov"] = (panel["cov"] - panel.book_typ) * 60 / base
    f["cov2"] = f["cov"].clip(-1, 3) ** 2 * np.sign(f["cov"])
    for name in ("m4", "m8", "l1", "med8"):
        f[name] = panel[name] / own - 1
    for name in ("lv7", "lv14", "lv28"):
        f[name] = panel[name] - 1
    f["ly"] = np.log((panel.ly / panel.ly_lvl).clip(0.3, 3))
    for name in (
        "hol", "eve", "after", "lw_sat", "lw_sun", "good_fri", "easter_sat", "easter_sun",
        "pre_xmas_wk", "dec", "early_jan", "s1", "c1", "s2", "c2", "xmas",
    ):
        f[name] = panel[name].astype(float)
    for name in ("holwk", "evewk", "xny", "xnywk", "prexwk"):
        f[name] = flags[name].astype(float)
    f["h"] = panel.h
    for w in range(7):
        f[f"w{w}"] = (panel.dow == w).astype(float)
    for name in ("cov", "exp", "lv14"):
        f[f"{name}_wk"] = f[name] * flags["wk"]
    f["cov_h"] = f["cov"] * (panel.h / 14)
    return f.replace([np.inf, -np.inf], np.nan).fillna(0)


def _ridge(x, y, weight, now, penalty: float = 600.0, knee: float = 0.12) -> np.ndarray:
    mean = np.average(x, axis=0, weights=weight)
    spread = np.sqrt(np.average((x - mean) ** 2, axis=0, weights=weight))
    spread = np.where(spread < 1e-6, 1e9, spread)
    z = (x - mean) / spread
    centre = np.average(y, weights=weight)
    gap, robust = y - centre, weight
    for _ in range(5):
        weighted = (z * robust[:, None]).T
        beta = solve(weighted @ z + penalty * np.eye(z.shape[1]), weighted @ gap, assume_a="pos")
        left = gap - z @ beta
        robust = weight / np.maximum(1, np.abs(left) / knee)
    return (now - mean) / spread @ beta + centre + np.average(left, weights=robust)


def _boosted(x: pd.DataFrame, y, weight, now: pd.DataFrame) -> np.ndarray:
    from lightgbm import LGBMRegressor

    fits = [
        LGBMRegressor(
            objective="l1", n_estimators=300, learning_rate=0.03, num_leaves=12,
            min_child_samples=60, subsample=0.7, subsample_freq=1, colsample_bytree=0.5,
            reg_lambda=5, verbose=-1, n_jobs=2, random_state=seed,
        ).fit(x, y, sample_weight=weight)
        for seed in range(3)
    ]
    return np.mean([fit.predict(now) for fit in fits], axis=0)


def _support_vector(x, y, weight, now) -> np.ndarray:
    from sklearn.svm import SVR

    x, y, weight = (values[::2].copy() for values in (x, y, weight))
    mean, spread = x.mean(0), x.std(0)
    spread[spread < 1e-6] = 1e9

    def scaled(values):
        return np.clip((values - mean) / spread, -6, 6)

    model = SVR(C=0.3, epsilon=0.05, gamma=0.004)
    return model.fit(scaled(x), y, sample_weight=weight).predict(scaled(now))


def _group(row) -> str:
    unusual = row.hol + row.eve + row.after + row.lw_sat > 0
    if unusual or (row.month == 12 and row.dom >= 15) or (row.month == 1 and row.dom <= 8):
        return "special"
    return _GROUPS[max(0, int(row.dow) - 3)]


def forecast_sales(net: pd.Series, book: np.ndarray, holidays: pd.Series) -> pd.DataFrame:
    net = net.where(net > MIN_TRADING_DAY)
    if net.notna().sum() < MIN_ORIGINS:
        raise ValueError("not enough sales history for the trial model")
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        panel = build_panel(net, book, holidays)
        if panel.empty or panel.origin.nunique() < MIN_ORIGINS or panel.dow.nunique() < 7:
            raise ValueError("not enough sales history for the trial model")
        base, flags = _day_type_base(panel)
        features = _features(panel, base, flags)
        origin = panel.origin.max()
        now = (panel.origin == origin).to_numpy()
        fit = panel.y.notna().to_numpy() & (panel.target <= origin).to_numpy()
        ratio = (panel.y.to_numpy()[fit] / base[fit]).clip(0.2, 4)
        age = origin + 1 - panel.origin.to_numpy()[fit]
        weight = (base[fit] / 20000) ** 0.5 * 0.5 ** (age / 365)
        x, x_now = features.to_numpy(dtype=float)[fit], features.to_numpy(dtype=float)[now]
        trees = features.assign(dow=panel.dow, lvl=base, covraw=panel["cov"], dom=panel.dom)
        predicted = np.mean(
            [
                _ridge(x, ratio, weight, x_now),
                _boosted(trees[fit], ratio, weight, trees[now]),
                _support_vector(x, ratio, weight, x_now),
            ],
            axis=0,
        ) * base[now]
    ahead = panel[now]
    bounds = np.array([_RANGE[_group(row)] for row in ahead.itertuples()])
    median = np.maximum(predicted, 0)
    return pd.DataFrame(
        {
            "date": net.index[ahead.target.to_numpy()],
            "median": median,
            "p10": median * bounds[:, 0],
            "p90": median * bounds[:, 1],
        }
    )
