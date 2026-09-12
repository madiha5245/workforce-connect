ALTER TABLE public.jobs
  ADD COLUMN IF NOT EXISTS min_experience_years integer NOT NULL DEFAULT 0;
