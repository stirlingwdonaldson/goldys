FROM python:3.11-slim

WORKDIR /app


RUN apt-get update \
    && apt-get install -y --no-install-recommends git ca-certificates libgomp1 \
    && rm -rf /var/lib/apt/lists/*


COPY requirements.txt .
RUN pip install --no-cache-dir torch --index-url https://download.pytorch.org/whl/cpu \
    && pip install --no-cache-dir -r requirements.txt

COPY predictor.py app.py external.py forecast.py sales_model.py item_usage.py ./
COPY data/ data/


ENV TIMESFM_CACHE_DIR=/timesfm-cache
VOLUME ["/timesfm-cache"]

EXPOSE 8001

CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8001"]
