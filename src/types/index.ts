export interface LiftingLog {
  id: string
  created_at: string
  date: string
  bodyweight: number | null
  lift: 'Bench' | 'Squat' | 'Deadlift' | 'PullUps' | 'PushUps'
  weight: number | null
  assist_lbs?: number | null
  sets: number | null
  reps: number | null
  volume: number | null
  est_1rm: number | null
  is_pr: boolean
  rpe: number | null
  set_type?: string | null
  session_id?: string | null
  duration_secs: number | null
}

export interface Goal {
  id: string
  created_at: string
  user_id: string
  title: string
  metric_key: string
  target_value: number
  target_unit: string
  xp_reward: number
  status: 'active' | 'completed'
  completed_at: string | null
}

export interface CardioSession {
  id: string
  created_at: string
  date: string
  activity: 'run' | 'bike' | 'swim' | 'walk'
  distance_miles: number
  duration_mins: number | null
  notes: string | null
}


export interface SkateSession {
  id: string
  created_at: string
  date: string
  miles: number
  duration: string | null
  avg_pace: number | null
  fastest_mile: number | null
  calories: number | null
}

export interface FortniteGame {
  id: string
  created_at: string
  date: string
  mode: 'Solos' | 'Duos' | 'Trios' | 'Squads' | 'Blitz' | 'Blitz Solos' | 'Blitz Duos' | 'Blitz Squads' | null
  season: string | null
  placement: number | null
  kills: number
  accuracy: number | null
  win: boolean
  is_ranked: boolean
  rank_name: string | null
}

export interface BasketballSession {
  id: string
  created_at: string
  date: string
  fg_made: number
  fg_attempted: number
  three_made: number
  three_attempted: number
  ft_made: number
  ft_attempted: number
  points: number
  assists: number
  rebounds: number
  steals: number
  blocks: number
  turnovers: number
  notes: string | null
}

export interface Book {
  id: string
  created_at: string
  date_finished: string | null
  title: string
  author: string | null
  genre: string | null
  pages: number | null
  rating: number | null
}

export interface SleepLog {
  id: string
  created_at: string
  date: string
  bedtime: string | null
  hours_slept: number | null
  wake_time: string | null
  sleep_score: number | null
  is_nap: boolean
}

export interface BodyweightLog {
  id: string
  created_at: string
  date: string
  weight_lbs: number
}

export interface PrHistory {
  id: string
  created_at: string
  date: string
  lift: string
  est_1rm: number
}

export interface Challenge {
  id: string
  created_at: string
  tier: 'Weekly' | 'Monthly' | 'Boss'
  challenge_name: string
  category: string | null
  target: string | null
  xp_reward: number
  status: string
  auto_verified: boolean
  notes: string | null
  completed_at: string | null
}

export interface ToRead {
  id: string
  created_at: string
  title: string
  author: string | null
  genre: string | null
  priority: 'High' | 'Medium' | 'Low' | null
  notes: string | null
}

export interface MoodLog {
  id: string
  created_at: string
  date: string
  mood: number | null
  energy: number | null
  stress: number | null
  activities: string | null
  notes: string | null
}

export type LiftType = string   // open — any exercise from the exercises table or custom
export type BookGenre = 'Fiction' | 'Fantasy' | 'Sci-Fi' | 'Non-Fiction' | 'Classic' | 'Other'

export interface GolfRound {
  id: string
  created_at: string
  date: string
  course: string
  holes: number
  score: number
  par: number
  putts: number | null
  fairways_hit: number | null
  fairways_possible: number | null
  gir: number | null
  notes: string | null
}

export interface DiscGolfRound {
  id: string
  created_at: string
  date: string
  course: string
  holes: number
  score: number
  par: number
  notes: string | null
}

export interface HikingSession {
  id: string
  created_at: string
  date: string
  trail: string
  distance_miles: number
  elevation_gain_ft: number | null
  duration_mins: number | null
  difficulty: string | null
  notes: string | null
}

export interface TableTennisGame {
  id: string
  created_at: string
  date: string
  win: boolean
  my_score: number | null
  opp_score: number | null
  game_type: string
  opponent: string | null
  notes: string | null
}

export interface ChessGame {
  id: string
  created_at: string
  date: string
  result: 'win' | 'loss' | 'draw'
  rating_after: number | null
  time_control: string
  color: string | null
  opponent: string | null
  opening: string | null
  notes: string | null
}

export interface VolleyballSession {
  id: string
  created_at: string
  date: string
  format: 'Indoor' | 'Sand'
  win: boolean
  sets_won: number | null
  sets_lost: number | null
  aces: number | null
  kills: number | null
  blocks: number | null
  digs: number | null
  assists: number | null
  my_score: number | null
  opp_score: number | null
  partner: string | null
  opponent: string | null
  notes: string | null
}

export interface SpikeballGame {
  id: string
  created_at: string
  date: string
  win: boolean
  my_score: number | null
  opp_score: number | null
  partner: string | null
  opponents: string | null
  notes: string | null
}

export interface PickleballGame {
  id: string
  created_at: string
  date: string
  win: boolean
  my_score: number | null
  opp_score: number | null
  game_type: string
  opponent: string | null
  notes: string | null
}

export interface Meal {
  id: string
  created_at: string
  date: string
  meal_type: 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack'
  name: string | null
  calories: number
  protein_g: number | null
  carbs_g: number | null
  fat_g: number | null
  fiber_g?: number | null
  sugar_g?: number | null
  sodium_mg?: number | null
  notes: string | null
}

export interface PoolGame {
  id: string
  created_at: string
  date: string
  win: boolean
  game_type: string
  opponent: string | null
  run_count: number | null
  break_and_run: boolean
  notes: string | null
}
