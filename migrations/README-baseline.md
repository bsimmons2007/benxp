# Baseline schema

Migrations here are incremental (phase1..phaseN) and assume a database that already holds the base tables.
To capture a full baseline for rebuilding from scratch, run once with the Supabase CLI logged in:

    supabase db dump --schema public -f migrations/baseline.sql
    supabase db dump --schema public --data-only --table exercises --table muscles --table exercise_muscle_activations -f migrations/seed-exercises.sql

Live public tables (Dec 2026): api_tokens, basketball_sessions, body_measurements, bodyweight_log, books, cardio_sessions,
challenges, chess_games, cron_auth, disc_golf_rounds, energy_log, exercise_muscle_activations, exercises, fortnite_games,
goals, golf_rounds, hiking_sessions, lifting_log, meals, mood_log, muscles, pickleball_games, pool_games, pr_history,
public_profiles, push_subscriptions, skate_sessions, sleep_log, spikeball_games, table_tennis_games, to_read,
user_audit_log, user_blocks, user_follows, user_preferences, user_privacy_settings, volleyball_sessions, water_log.

`exercises`, `muscles` and `exercise_muscle_activations` hold reference data the app depends on; a fresh project needs them seeded.
