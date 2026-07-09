import { createClient } from "@supabase/supabase-js";

// Fill these in from your Supabase project: Settings -> API
// (Safe to expose in client code — the "anon" key is public by design;
// real protection comes from Row Level Security policies in the database.)
const SUPABASE_URL = "https://bfrcuifyivjpqghzlzbv.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJmcmN1aWZ5aXZqcHFnaHpsemJ2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM1NzU3MzYsImV4cCI6MjA5OTE1MTczNn0.jtVEuOveXUs0QODngl5sndBmS9blNLKWH64UlEH0qdk";


export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
