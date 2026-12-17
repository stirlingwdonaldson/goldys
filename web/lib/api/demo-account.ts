import type { CookieJar } from "./cookies";
import { ApiError } from "./errors";
import { validateVenueSettings, WEEKDAYS } from "@/lib/settings/venue";
import type { Api, ManagedUser, VenueSettings } from "./types";

export const DEMO_TEMPORARY_PASSWORD = "temporary";

export const DEMO_MUST_CHANGE = "must-change";

type AccountApi = Pick<Api, "changePassword" | "getVenueSettings" | "saveVenueSettings" | "listUsers" | "createUser" | "updateUser" | "resetUserPassword">;

const initialVenue: VenueSettings = {
  address: "66 Goldys Street, Collingwood, VIC 3066",
  revision: 0,
  hours: WEEKDAYS.map((day, i) => ({
    day, opensAt: i < 4 ? "15:00" : "12:00", closesAt: i === 6 ? "23:00" : "01:30", closesNextDay: i !== 6, closed: false,
  })),
};

const initialUsers: ManagedUser[] = [
  { id: "user-owner", email: "owner@goldys.example", displayName: "Demo Owner", active: true, createdAt: "2026-09-19T09:00:00Z", self: true },
  { id: "user-gm", email: "gm@goldys.example", displayName: "Venue Manager", active: true, createdAt: "2026-10-02T09:00:00Z", self: false },
  { id: "user-former", email: "former@goldys.example", displayName: "Former Owner", active: false, createdAt: "2026-06-11T09:00:00Z", self: false },
];

interface DemoAccountStore { venue: VenueSettings; users: ManagedUser[] }

const STORE_KEY = Symbol.for("goldys.demo-account");

function store(): DemoAccountStore {
  const holder = globalThis as typeof globalThis & { [STORE_KEY]?: DemoAccountStore };
  holder[STORE_KEY] ??= { venue: structuredClone(initialVenue), users: structuredClone(initialUsers) };
  return holder[STORE_KEY];
}

const MIN_PASSWORD = 8;

function invalid(message: string): ApiError {
  return new ApiError("VALIDATION_FAILED", message, undefined, undefined, { status: 400, kind: "http" });
}

export function createDemoAccountApi(jar: CookieJar, sessionCookie: string): AccountApi {
  const state = store();
  return {
    async changePassword(input) {
      if (!input.currentPassword) throw invalid("Current password is incorrect");
      if (input.newPassword.length < MIN_PASSWORD) throw invalid(`Password must be at least ${MIN_PASSWORD} characters`);
      if (input.newPassword === input.currentPassword) throw invalid("Choose a password you have not used");
      jar.set({ name: sessionCookie, value: "1", path: "/", httpOnly: true, sameSite: "lax" });
    },

    async getVenueSettings() {
      return structuredClone(state.venue);
    },

    async saveVenueSettings(settings) {
      validateVenueSettings(settings);
      if (settings.revision !== state.venue.revision) throw invalid("Venue details changed since you opened them. Reload before saving.");
      state.venue = structuredClone({ ...settings, address: settings.address.trim(), revision: settings.revision + 1 });
      return structuredClone(state.venue);
    },

    async listUsers() {
      return state.users.map(user => ({ ...user }));
    },

    async createUser(input) {
      const email = input.email.trim().toLowerCase();
      if (state.users.some(user => user.email === email)) throw invalid(`An account already exists for ${email}`);
      if (input.password.length < MIN_PASSWORD) throw invalid(`Password must be at least ${MIN_PASSWORD} characters`);
      const created: ManagedUser = {
        id: crypto.randomUUID(), email, displayName: input.displayName.trim(), active: true, createdAt: new Date().toISOString(), self: false,
      };
      state.users = [...state.users, created];
      return { ...created };
    },

    async updateUser(id, input) {
      const found = state.users.find(user => user.id === id);
      if (!found) throw invalid("Account not found");
      if (input.active === false && found.self) throw invalid("You cannot deactivate your own account");
      const updated: ManagedUser = {
        ...found,
        ...(input.displayName !== undefined ? { displayName: input.displayName.trim() } : {}),
        ...(input.active !== undefined ? { active: input.active } : {}),
      };
      state.users = state.users.map(user => (user.id === id ? updated : user));
      return { ...updated };
    },

    async resetUserPassword(id, password) {
      if (!state.users.some(user => user.id === id)) throw invalid("Account not found");
      if (password.length < MIN_PASSWORD) throw invalid(`Password must be at least ${MIN_PASSWORD} characters`);
    },
  };
}
