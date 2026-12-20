import { useState, useEffect } from "react";
import { User } from "@supabase/supabase-js";
import { supabase } from "./supabase";

/**
 * Admin status comes only from app_metadata, which users cannot edit themselves.
 * (user_metadata is writable by the user, so it must never grant admin access.)
 * Set it with supabase_security_hardening.sql.
 */
export function isAdminUser(user: User | null | undefined) {
    return user?.app_metadata?.is_admin === true;
}

export const authService = {
    async signIn(email: string, pass: string) {
        return supabase.auth.signInWithPassword({
            email,
            password: pass,
        });
    },
    async signUp(email: string, pass: string) {
        return supabase.auth.signUp({
            email,
            password: pass,
        });
    },
    async signOut() {
        return supabase.auth.signOut();
    }
};

export function useAuth() {
    const [user, setUser] = useState<User | null>(null);
    const [isAdmin, setIsAdmin] = useState<boolean>(false);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        // 1. Get initial session
        supabase.auth.getSession().then(({ data: { session } }) => {
            if (session?.user) {
                setUser(session.user);
                setIsAdmin(isAdminUser(session.user));
            }
            setLoading(false);
        });

        // 2. Listen for auth changes
        const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
            const currentUser = session?.user ?? null;
            setUser(currentUser);
            setIsAdmin(isAdminUser(currentUser));
            setLoading(false);
        });

        return () => {
            subscription.unsubscribe();
        };
    }, []);

    return { user, isAdmin, loading };
}
