import React, { createContext, useCallback, useContext, useState } from "react";
import { api } from "../lib/api";

const AuthContext = createContext(null);

export const STAFF_ROLES = [
  "super_admin",
  "company_admin",
  "admin",
  "hr_manager",
  "hr",
  "recruiter",
  "interviewer",
];

function readStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser);

  const login = useCallback(async (credentials) => {
    const { data } = await api.post("/auth/login", credentials);
    localStorage.setItem("token", data.token);
    localStorage.setItem("user", JSON.stringify(data.user));
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async (payload) => {
    const { data } = await api.post("/auth/register", payload);
    return data;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
  }, []);

  const updateUserState = useCallback((nextUser) => {
    if (!nextUser) return;
    setUser((prev) => {
      const merged = {
        ...(prev || {}),
        id: nextUser._id || nextUser.id || prev?.id,
        name: nextUser.name ?? prev?.name,
        email: nextUser.email ?? prev?.email,
        role: nextUser.role ?? prev?.role,
        company: nextUser.company ?? prev?.company,
      };
      localStorage.setItem("user", JSON.stringify(merged));
      return merged;
    });
  }, []);

  const isStaff = user ? STAFF_ROLES.includes(user.role) : false;

  return (
    <AuthContext.Provider
      value={{ user, isStaff, login, register, logout, updateUserState }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
