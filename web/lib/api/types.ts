import type { CurrentUser } from "./auth-schema";

export type { CurrentUser } from "./auth-schema";

export interface LoginInput {
  email: string;
  password: string;
}

export interface Api {
  currentUser(): Promise<CurrentUser | null>;
  login(input: LoginInput): Promise<CurrentUser>;
  logout(): Promise<void>;
}
