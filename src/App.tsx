
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Activity, Bell, Building2, CalendarDays, ChevronRight, CircleDollarSign,
  ClipboardList, LayoutDashboard, LogOut, MapPinned, ShieldCheck,
  Users, UserRound, RefreshCw
} from 'lucide-react'
import { supabase } from './lib/supabase'
import type { Club, District, Region, RoleAssignment } from './types'

type Profile = { full_name: string }

export default function App() {
  const [session, setSession] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [profile, setProfile] = useState<Profile | null>(null)
  const [assignment, setAssignment] = useState<RoleAssignment | null>(null)
  const [district, setDistrict] = useState<District | null>(null)
  const [regions, setRegions] = useState<Region[]>([])
  const [clubs, setClubs] = useState<Club[]>([])
  const [dataLoading, setDataLoading] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (sessionError) setError(sessionError.message)
      setSession(data.session)
      setLoading(false)
    })

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, newSession) => {
        setSession(newSession)
      }
    )

    return () => listener.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (session?.user) void loadDashboard()
    else {
      setProfile(null)
      setAssignment(null)
      setDistrict(null)
      setRegions([])
      setClubs([])
    }
  }, [session?.user?.id])

  async function signIn(event: FormEvent) {
    event.preventDefault()
    setError('')

    const { error: signInError } =
      await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })

    if (signInError) setError(signInError.message)
  }

  async function signOut() {
    await supabase.auth.signOut()
  }

  async function loadDashboard() {
    setDataLoading(true)
    setError('')

    try {
      const userId = session.user.id

      const [profileResult, roleResult] = await Promise.all([
        supabase
          .from('profiles')
          .select('full_name')
          .eq('id', userId)
          .single(),

        supabase
          .from('user_role_assignments')
          .select('id, role, district_id, region_id, club_id, is_active')
          .eq('user_id', userId)
          .eq('is_active', true)
          .limit(1)
          .maybeSingle(),
      ])

      if (profileResult.error) throw profileResult.error
      if (roleResult.error) throw roleResult.error

      setProfile(profileResult.data)
      setAssignment(roleResult.data)

      if (!roleResult.data) {
        setError(
          'Your account is signed in, but no active organizational role has been assigned. Ask the authorized administrator to assign your role.'
        )
        return
      }

      if (
        roleResult.data.role === 'GOVERNOR' &&
        roleResult.data.district_id
      ) {
        const { data: districtData, error: districtError } =
          await supabase
            .from('districts')
            .select('id, name, district_code')
            .eq('id', roleResult.data.district_id)
            .single()

        if (districtError) throw districtError
        setDistrict(districtData)

        const { data: regionData, error: regionError } =
          await supabase
            .from('regions')
            .select('id, name, region_code, district_id')
            .eq('district_id', districtData.id)
            .order('name')

        if (regionError) throw regionError
        setRegions(regionData || [])

        const { data: clubData, error: clubError } =
          await supabase
            .from('clubs')
            .select('id, name, club_code, status, region_id')
            .in(
              'region_id',
              (regionData || []).map((r) => r.id).length
                ? (regionData || []).map((r) => r.id)
                : ['00000000-0000-0000-0000-000000000000']
            )
            .order('name')

        if (clubError) throw clubError
        setClubs(clubData || [])
      } else {
        setError(
          'The first dashboard release is configured for the District Governor. Regional and club dashboards will be added in the next development milestone.'
        )
      }
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Unable to load dashboard.'
      )
    } finally {
      setDataLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="center-screen">
        Loading Vasavi Clubs Digital 360°…
      </div>
    )
  }

  // LOGIN SCREEN
  if (!session) {
    return (
      <main className="login-page">
        <section className="login-card">

          <img
            src="/logo.png"
            alt="Vasavi Clubs International Digital 360"
            className="login-logo"
          />

          <p className="eyebrow">
            VASAVI CLUBS INTERNATIONAL
          </p>

          <h1>Digital 360°</h1>

          <p className="muted">
            District administration and club management platform
          </p>

          <form onSubmit={signIn} className="login-form">
            <label>Email address</label>

            <input
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              required
            />

            <label>Password</label>

            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              required
            />

            {error && <p className="error">{error}</p>}

            <button className="primary-button" type="submit">
              Sign in
            </button>
          </form>

          <p className="small-note">
            Accounts are created by an authorized administrator.
            Public sign-up is disabled.
          </p>

        </section>
      </main>
    )
  }

  const isGovernor = assignment?.role === 'GOVERNOR'

  // DASHBOARD
  return (
    <div className="app-shell">

      <aside className="sidebar">

        <div className="sidebar-brand">

          <img
            src="/logo.png"
            alt="Vasavi Clubs Digital 360"
            className="sidebar-logo"
          />

          <div>
            <strong>Vasavi Clubs</strong>
            <span>Digital 360°</span>
          </div>

        </div>

        <div className="nav-label">WORKSPACE</div>

        <div className="nav-item active">
          <LayoutDashboard size={18} /> Dashboard
        </div>

        <div className="nav-item">
          <MapPinned size={18} /> Regions
        </div>

        <div className="nav-item">
          <Building2 size={18} /> Clubs
        </div>

        <div className="nav-item">
          <Users size={18} /> Members
        </div>

        <div className="nav-item">
          <ShieldCheck size={18} /> Leadership
        </div>

        <div className="nav-label">OPERATIONS</div>

        <div className="nav-item">
          <CalendarDays size={18} /> Events
        </div>

        <div className="nav-item">
          <CircleDollarSign size={18} /> Finance
        </div>

        <div className="nav-item">
          <ClipboardList size={18} /> Reports
        </div>

        <div className="sidebar-bottom">

          <div className="user-mini">
            <UserRound size={18} />
            <span>{profile?.full_name || session.user.email}</span>
          </div>

          <button className="logout-button" onClick={signOut}>
            <LogOut size={17} /> Sign out
          </button>

        </div>
      </aside>

      <main className="main-content">

        <header className="topbar">

          <div>
            <span className="breadcrumb">Workspace</span>
            <ChevronRight size={15} />
            <strong>Dashboard</strong>
          </div>

          <div className="top-actions">
            <span className="role-chip">
              {assignment?.role?.replaceAll('_', ' ') || 'NO ROLE'}
            </span>
            <Bell size={19} />
          </div>

        </header>

        <section className="page-heading">

          <div>
            <p className="eyebrow">DISTRICT ADMINISTRATION</p>

            <h1>Governor Dashboard</h1>

            <p className="muted">
              {district
                ? `${district.name} · ${district.district_code}`
                : 'Welcome to Vasavi Clubs Digital 360°'}
            </p>
          </div>

          <button
            className="refresh-button"
            onClick={() => void loadDashboard()}
            disabled={dataLoading}
          >
            <RefreshCw size={16} /> Refresh
          </button>

        </section>

        {error && <div className="notice">{error}</div>}

        {!isGovernor && assignment && (
          <div className="notice">
            This first release contains the Governor dashboard.
            Your {assignment.role.replaceAll('_', ' ')} dashboard
            will be enabled in the next milestone.
          </div>
        )}

        {isGovernor && (
          <>

            <div className="welcome-banner">

              <div>
                <p>WELCOME BACK</p>
                <h2>{profile?.full_name || 'District Governor'}</h2>
                <span>Here is your district overview.</span>
              </div>

              <div className="banner-icon">
                <LayoutDashboard size={48} />
              </div>

            </div>

            <div className="stats-grid">

              <StatCard
                icon={<MapPinned />}
                label="Total Regions"
                value={dataLoading ? '…' : String(regions.length)}
              />

              <StatCard
                icon={<Building2 />}
                label="Total Clubs"
                value={dataLoading ? '…' : String(clubs.length)}
              />

              <StatCard
                icon={<Users />}
                label="Active Clubs"
                value={
                  dataLoading
                    ? '…'
                    : String(
                        clubs.filter(
                          (c) => c.status === 'ACTIVE'
                        ).length
                      )
                }
              />

              <StatCard
                icon={<Activity />}
                label="District Status"
                value={
                  district
                    ? district.status || 'ACTIVE'
                    : '—'
                }
              />

            </div>

            <section className="panel">

              <div className="panel-heading">

                <div>
                  <h3>Regional overview</h3>
                  <p>Regions assigned to your district</p>
                </div>

                <span className="count-pill">
                  {regions.length} regions
                </span>

              </div>

              {dataLoading ? (
                <p className="muted">
                  Loading regional information…
                </p>
              ) : regions.length === 0 ? (
                <div className="empty-state">
                  No regions have been created yet. Add regions
                  through the authorized database setup until
                  the management screen is available.
                </div>
              ) : (
                <div className="table-wrap">

                  <table>
                    <thead>
                      <tr>
                        <th>Region</th>
                        <th>Region code</th>
                        <th>Clubs</th>
                        <th>Status</th>
                      </tr>
                    </thead>

                    <tbody>
                      {regions.map((region) => {
                        const count = clubs.filter(
                          (club) => club.region_id === region.id
                        ).length

                        return (
                          <tr key={region.id}>
                            <td><strong>{region.name}</strong></td>
                            <td>{region.region_code}</td>
                            <td>{count}</td>
                            <td>
                              <span className="status-dot">
                                Active
                              </span>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>

                </div>
              )}

            </section>

            <section className="panel">

              <div className="panel-heading">

                <div>
                  <h3>Recently registered clubs</h3>
                  <p>Clubs across all assigned regions</p>
                </div>

                <span className="count-pill">
                  {clubs.length} clubs
                </span>

              </div>

              {clubs.length === 0 ? (
                <div className="empty-state">
                  Club information will appear here after
                  clubs are registered.
                </div>
              ) : (
                <div className="club-list">

                  {clubs.slice(0, 6).map((club) => (
                    <div className="club-row" key={club.id}>

                      <div className="club-avatar">
                        <Building2 size={18} />
                      </div>

                      <div className="club-name">
                        <strong>{club.name}</strong>
                        <span>{club.club_code}</span>
                      </div>

                      <span className="status-dot">
                        {club.status}
                      </span>

                    </div>
                  ))}

                </div>
              )}

            </section>

          </>
        )}

        <footer>
          Vasavi Clubs Digital 360° · Community service project ·
          Initial development release
        </footer>

      </main>
    </div>
  )
}

function StatCard({
  icon,
  label,
  value
}: {
  icon: React.ReactNode
  label: string
  value: string
}) {
  return (
    <div className="stat-card">
      <div className="stat-icon">{icon}</div>
      <p>{label}</p>
      <strong>{value}</strong>
    </div>
  )
}
