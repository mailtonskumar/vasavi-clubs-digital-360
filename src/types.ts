
export type Role =
  | 'PLATFORM_ADMIN'
  | 'GOVERNOR'
  | 'DISTRICT_SECRETARY'
  | 'DISTRICT_TREASURER'
  | 'REGIONAL_CHAIRMAN'
  | 'REGIONAL_SECRETARY'
  | 'REGIONAL_TREASURER'
  | 'CLUB_PRESIDENT'
  | 'CLUB_SECRETARY'
  | 'CLUB_TREASURER'
  | 'CLUB_MEMBER'

export interface RoleAssignment {
  id: string
  role: Role
  district_id: string | null
  region_id: string | null
  club_id: string | null
  is_active: boolean
}

export interface District {
  id: string
  name: string
  district_code: string
}

export interface Region {
  id: string
  name: string
  region_code: string
  district_id: string
}

export interface Club {
  id: string
  name: string
  club_code: string | null
  status: string
  region_id: string
}

export type LeadershipPosition =
  | 'PRESIDENT'
  | 'SECRETARY'
  | 'TREASURER'
  | 'EXECUTIVE_MEMBER'

export interface ClubLeadership {
  id: string
  club_id: string
  position: LeadershipPosition
  full_name: string
  mobile_number: string | null
  email: string | null
  term_start: string | null
  term_end: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}
