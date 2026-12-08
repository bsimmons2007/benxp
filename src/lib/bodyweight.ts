import { supabase } from './supabase'

/** Most recent weight from the Measurements tab (body_measurements), or null if none logged. */
export async function getLatestBodyweight(userId: string): Promise<number | null> {
  const { data } = await supabase
    .from('body_measurements')
    .select('weight_lbs')
    .eq('user_id', userId)
    .not('weight_lbs', 'is', null)
    .order('date', { ascending: false })
    .limit(1)
  const w = Number(data?.[0]?.weight_lbs)
  return w > 0 ? w : null
}
