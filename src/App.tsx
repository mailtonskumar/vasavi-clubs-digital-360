import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Activity, Bell, Building2, CalendarDays, ChevronRight, CircleDollarSign,
  ClipboardList, LayoutDashboard, LogOut, MapPinned, ShieldCheck,
  Users, UserRound, RefreshCw, ArrowLeft, Mail, Phone, Hash, Plus, Pencil, Trash2, X
} from 'lucide-react'
import { supabase } from './lib/supabase'
import type { Club, ClubLeadership, LeadershipPosition, District, Region, RoleAssignment } from './types'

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
  const [selectedClub, setSelectedClub] = useState<Club | null>(null)
  const [leadership, setLeadership] = useState<ClubLeadership[]>([])
  const [leadershipLoading, setLeadershipLoading] = useState(false)
  const [showLeadershipForm, setShowLeadershipForm] = useState(false)
  const [editingLeader, setEditingLeader] = useState<ClubLeadership | null>(null)
  const [leaderName, setLeaderName] = useState('')
  const [leaderPosition, setLeaderPosition] = useState<LeadershipPosition>('PRESIDENT')
  const [leaderMobile, setLeaderMobile] = useState('')
  const [leaderEmail, setLeaderEmail] = useState('')
  const [termStart, setTermStart] = useState('')
  const [termEnd, setTermEnd] = useState('')
  const [leaderSaving, setLeaderSaving] = useState(false)
  const [leadershipMessage, setLeadershipMessage] = useState('')
  const [activePage, setActivePage] = useState('dashboard')
  const [showClubForm, setShowClubForm] = useState(false)
  const [clubName, setClubName] = useState('')
  const [clubCode, setClubCode] = useState('')
  const [clubRegionId, setClubRegionId] = useState('')
  const [clubStatus, setClubStatus] = useState('ACTIVE')
  const [clubSaving, setClubSaving] = useState(false)
  const [clubMessage, setClubMessage] = useState('')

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
      setSelectedClub(null)
      setActivePage('dashboard')
      setLeadership([])
      setShowLeadershipForm(false)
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
        setSelectedClub(null)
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

  function startAddClub() {
    setClubName('')
    setClubCode('')
    setClubRegionId(regions[0]?.id || '')
    setClubStatus('ACTIVE')
    setClubMessage('')
    setShowClubForm(true)
  }

  async function saveClub(event: FormEvent) {
    event.preventDefault()
    if (!district || !clubRegionId || !clubName.trim()) return
    if (!regions.some((region) => region.id === clubRegionId)) {
      setClubMessage('Please select a region within your district.')
      return
    }
    setClubSaving(true)
    setClubMessage('')
    try {
      const { error: insertError } = await supabase.from('clubs').insert({
        region_id: clubRegionId,
        name: clubName.trim(),
        club_code: clubCode.trim() || null,
        status: clubStatus,
      })
      if (insertError) throw insertError
      setShowClubForm(false)
      setClubMessage('Club registered successfully.')
      await loadDashboard()
    } catch (e: any) {
  console.error('Club registration error:', e)

  setClubMessage(
    e?.message ||
    e?.details ||
    e?.hint ||
    JSON.stringify(e) ||
    'Unable to register club.'
  )
} finally {
      setClubSaving(false)
    }
  }

  async function openClub(club: Club) {
    setSelectedClub(club)
    setLeadership([])
    setLeadershipMessage('')
    setShowLeadershipForm(false)
    setLeadershipLoading(true)
    const { data, error: fetchError } = await supabase
      .from('club_leadership')
      .select('*')
      .eq('club_id', club.id)
      .order('position')
      .order('full_name')
    if (fetchError) setLeadershipMessage(fetchError.message)
    else setLeadership(data || [])
    setLeadershipLoading(false)
  }

  function startAddLeader() {
    setEditingLeader(null)
    setLeaderName('')
    setLeaderPosition('PRESIDENT')
    setLeaderMobile('')
    setLeaderEmail('')
    setTermStart('')
    setTermEnd('')
    setShowLeadershipForm(true)
  }

  function startEditLeader(person: ClubLeadership) {
    setEditingLeader(person)
    setLeaderName(person.full_name)
    setLeaderPosition(person.position)
    setLeaderMobile(person.mobile_number || '')
    setLeaderEmail(person.email || '')
    setTermStart(person.term_start || '')
    setTermEnd(person.term_end || '')
    setShowLeadershipForm(true)
  }

  async function saveLeader(event: FormEvent) {
    event.preventDefault()
    if (!selectedClub) return
    setLeaderSaving(true)
    setLeadershipMessage('')
    const payload = {
      club_id: selectedClub.id,
      position: leaderPosition,
      full_name: leaderName.trim(),
      mobile_number: leaderMobile.trim() || null,
      email: leaderEmail.trim() || null,
      term_start: termStart || null,
      term_end: termEnd || null,
      is_active: true,
      updated_at: new Date().toISOString(),
    }
    let result
    if (editingLeader) {
      result = await supabase.from('club_leadership').update(payload).eq('id', editingLeader.id)
    } else {
      // For the three principal offices, update the existing active office holder instead of creating duplicates.
      if (leaderPosition !== 'EXECUTIVE_MEMBER') {
        const existing = leadership.find((x) => x.position === leaderPosition && x.is_active)
        if (existing) {
          result = await supabase.from('club_leadership').update(payload).eq('id', existing.id)
        } else {
          result = await supabase.from('club_leadership').insert(payload)
        }
      } else {
        result = await supabase.from('club_leadership').insert(payload)
      }
    }
    if (result?.error) setLeadershipMessage(result.error.message)
    else {
      setShowLeadershipForm(false)
      await openClub(selectedClub)
      setLeadershipMessage('Leadership details saved successfully.')
    }
    setLeaderSaving(false)
  }

  async function deleteLeader(person: ClubLeadership) {
    if (!window.confirm(`Remove ${person.full_name} from this leadership list?`)) return
    const { error: deleteError } = await supabase.from('club_leadership').delete().eq('id', person.id)
    if (deleteError) setLeadershipMessage(deleteError.message)
    else if (selectedClub) await openClub(selectedClub)
  }

  if (loading) {
    return (
      <div className="center-screen">
        Loading Vasavi Clubs Digital 360Â°â€¦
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

          <h1>Digital 360Â°</h1>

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
            <span>Digital 360Â°</span>
          </div>

        </div>

        <div className="nav-label">WORKSPACE</div>

        <button type="button" className={`nav-item ${activePage === 'dashboard' ? 'active' : ''}`} onClick={() => { setActivePage('dashboard'); setSelectedClub(null) }}>
          <LayoutDashboard size={18} /> Dashboard
        </button>

        <button type="button" className={`nav-item ${activePage === 'regions' ? 'active' : ''}`} onClick={() => { setActivePage('regions'); setSelectedClub(null) }}>
          <MapPinned size={18} /> Regions
        </button>

        <button type="button" className={`nav-item ${activePage === 'clubs' ? 'active' : ''}`} onClick={() => { setActivePage('clubs'); setSelectedClub(null) }}>
          <Building2 size={18} /> Clubs
        </button>

        <button type="button" className={`nav-item ${activePage === 'members' ? 'active' : ''}`} onClick={() => { setActivePage('members'); setSelectedClub(null) }}>
          <Users size={18} /> Members
        </button>

        <button type="button" className={`nav-item ${activePage === 'leadership' ? 'active' : ''}`} onClick={() => { setActivePage('leadership'); setSelectedClub(null) }}>
          <ShieldCheck size={18} /> Leadership
        </button>

        <div className="nav-label">OPERATIONS</div>

        <button type="button" className={`nav-item ${activePage === 'events' ? 'active' : ''}`} onClick={() => { setActivePage('events'); setSelectedClub(null) }}>
          <CalendarDays size={18} /> Events
        </button>

        <button type="button" className={`nav-item ${activePage === 'finance' ? 'active' : ''}`} onClick={() => { setActivePage('finance'); setSelectedClub(null) }}>
          <CircleDollarSign size={18} /> Finance
        </button>

        <button type="button" className={`nav-item ${activePage === 'reports' ? 'active' : ''}`} onClick={() => { setActivePage('reports'); setSelectedClub(null) }}>
          <ClipboardList size={18} /> Reports
        </button>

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

            <h1>{selectedClub ? selectedClub.name : 'Governor Dashboard'}</h1>

            <p className="muted">
              {selectedClub
                ? 'Club overview and registration details'
                : district
                  ? `${district.name} Â· ${district.district_code}`
                  : 'Welcome to Vasavi Clubs Digital 360Â°'}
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

        {isGovernor && activePage === 'dashboard' && (
          <>
            {selectedClub ? (
              <>
              <section className="panel club-details-panel">
                <div className="panel-heading">
                  <div><h3>Club details</h3><p>Basic information currently recorded for this club</p></div>
                  <button className="refresh-button" onClick={() => { setSelectedClub(null); setLeadership([]) }}><ArrowLeft size={16} /> Back to dashboard</button>
                </div>
                <div className="club-detail-grid">
                  <div className="club-detail-item"><span>Club name</span><strong>{selectedClub.name}</strong></div>
                  <div className="club-detail-item"><span>Club code</span><strong>{selectedClub.club_code || 'Not assigned yet'}</strong></div>
                  <div className="club-detail-item"><span>Status</span><strong>{selectedClub.status}</strong></div>
                  <div className="club-detail-item"><span>Region</span><strong>{regions.find((r) => r.id === selectedClub.region_id)?.name || '—'}</strong></div>
                </div>
              </section>

              <section className="panel leadership-panel">
                <div className="panel-heading">
                  <div><h3>Club Leadership</h3><p>President, Secretary, Treasurer and Executive Committee</p></div>
                  <button className="primary-button compact-button" type="button" onClick={startAddLeader}><Plus size={15} /> Add leadership</button>
                </div>
                {leadershipMessage && <p className="leadership-message">{leadershipMessage}</p>}
                {leadershipLoading ? <div className="empty-state">Loading leadership details…</div> : leadership.length === 0 ? <div className="empty-state">No leadership details added yet. Select “Add leadership” to register office bearers.</div> : (
                  <div className="leadership-list">
                    {(['PRESIDENT','SECRETARY','TREASURER','EXECUTIVE_MEMBER'] as LeadershipPosition[]).map((position) => {
                      const people = leadership.filter((person) => person.position === position)
                      if (!people.length) return null
                      return <div className="leadership-group" key={position}>
                        <h4>{position === 'EXECUTIVE_MEMBER' ? 'Executive Committee Members' : position.charAt(0) + position.slice(1).toLowerCase()}</h4>
                        {people.map((person) => <div className="leader-row" key={person.id}>
                          <div className="leader-avatar"><UserRound size={18}/></div>
                          <div className="leader-info"><strong>{person.full_name}</strong><span>{person.mobile_number || 'No mobile'}{person.email ? ` · ${person.email}` : ''}</span></div>
                          <span className="status-dot">{person.is_active ? 'ACTIVE' : 'INACTIVE'}</span>
                          <button className="icon-action" type="button" title="Edit" onClick={() => startEditLeader(person)}><Pencil size={15}/></button>
                          <button className="icon-action danger-action" type="button" title="Delete" onClick={() => void deleteLeader(person)}><Trash2 size={15}/></button>
                        </div>)}
                      </div>
                    })}
                  </div>
                )}
                {showLeadershipForm && <form className="leadership-form" onSubmit={saveLeader}>
                  <div className="form-heading"><h3>{editingLeader ? 'Edit leadership details' : 'Add leadership details'}</h3><button className="icon-action" type="button" onClick={() => setShowLeadershipForm(false)}><X size={17}/></button></div>
                  <label>Position<select value={leaderPosition} onChange={(e) => setLeaderPosition(e.target.value as LeadershipPosition)}><option value="PRESIDENT">President</option><option value="SECRETARY">Secretary</option><option value="TREASURER">Treasurer</option><option value="EXECUTIVE_MEMBER">Executive Committee Member</option></select></label>
                  <label>Full name<input value={leaderName} onChange={(e) => setLeaderName(e.target.value)} placeholder="Enter full name" required/></label>
                  <div className="form-two-columns">
                    <label>Mobile number<input value={leaderMobile} onChange={(e) => setLeaderMobile(e.target.value)} inputMode="tel" placeholder="Optional"/></label>
                    <label>Email address<input type="email" value={leaderEmail} onChange={(e) => setLeaderEmail(e.target.value)} placeholder="Optional"/></label>
                  </div>
                  <div className="form-two-columns">
                    <label>Term start<input type="date" value={termStart} onChange={(e) => setTermStart(e.target.value)}/></label>
                    <label>Term end<input type="date" value={termEnd} onChange={(e) => setTermEnd(e.target.value)}/></label>
                  </div>
                  <div className="form-actions"><button type="button" className="refresh-button" onClick={() => setShowLeadershipForm(false)}>Cancel</button><button type="submit" className="primary-button" disabled={leaderSaving}>{leaderSaving ? 'Saving…' : 'Save leadership'}</button></div>
                </form>}
              </section>
              </>
            ) : (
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
                value={dataLoading ? 'â€¦' : String(regions.length)}
              />

              <StatCard
                icon={<Building2 />}
                label="Total Clubs"
                value={dataLoading ? 'â€¦' : String(clubs.length)}
              />

              <StatCard
                icon={<Users />}
                label="Active Clubs"
                value={
                  dataLoading
                    ? 'â€¦'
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
                    : 'â€”'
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
                  Loading regional informationâ€¦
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

                  {clubs.map((club) => (
                    <button
                      className="club-row club-row-button"
                      key={club.id}
                      type="button"
                      onClick={() => void openClub(club)}
                      aria-label={`View details for ${club.name}`}
                    >

                      <div className="club-avatar">
                        <Building2 size={18} />
                      </div>

                      <div className="club-name">
                        <strong>{club.name}</strong>
                        <span>{club.club_code || 'Club code not assigned'}</span>
                      </div>

                      <span className="status-dot">
                        {club.status}
                      </span>
                      <ChevronRight size={18} />
                    </button>
                  ))}

                </div>
              )}

            </section>
              </>
            )}
          </>
        )}

        {isGovernor && activePage !== 'dashboard' && (
          <section className="panel">
            <div className="panel-heading">
              <div>
                <h3>{({ regions: 'Regions', clubs: 'Club Management', members: 'Members', leadership: 'Club Leadership', events: 'Events', finance: 'Finance', reports: 'Reports' } as Record<string, string>)[activePage]}</h3>
                <p>District V205A · Region VII</p>
              </div>
              {activePage === 'clubs' ? (
                <div className="club-heading-actions">
                  <span className="count-pill">{clubs.length} clubs</span>
                  <button className="primary-button compact-button" type="button" onClick={startAddClub} disabled={regions.length === 0}><Plus size={15} /> Add New Club</button>
                </div>
              ) : <span className="count-pill">{activePage === 'regions' ? `${regions.length} regions` : ''}</span>}
            </div>
            {activePage === 'clubs' && clubMessage && <p className="leadership-message">{clubMessage}</p>}
            {activePage === 'clubs' && showClubForm && (
              <form className="leadership-form" onSubmit={saveClub}>
                <div className="form-heading"><h3>Register New Club</h3><button className="icon-action" type="button" onClick={() => setShowClubForm(false)}><X size={17} /></button></div>
                <label>Club Name<input value={clubName} onChange={(e) => setClubName(e.target.value)} placeholder="Enter club name" required /></label>
                <div className="form-two-columns">
                  <label>Club Code (optional)<input value={clubCode} onChange={(e) => setClubCode(e.target.value)} placeholder="Enter club code" /></label>
                  <label>Region<select value={clubRegionId} onChange={(e) => setClubRegionId(e.target.value)} required><option value="">Select region</option>{regions.map((region) => <option key={region.id} value={region.id}>{region.name} ({region.region_code})</option>)}</select></label>
                </div>
                <label>Status<select value={clubStatus} onChange={(e) => setClubStatus(e.target.value)}><option value="ACTIVE">ACTIVE</option><option value="INACTIVE">INACTIVE</option></select></label>
                <div className="form-actions"><button type="button" className="refresh-button" onClick={() => setShowClubForm(false)}>Cancel</button><button type="submit" className="primary-button" disabled={clubSaving || !clubRegionId}>{clubSaving ? 'Saving…' : 'Save Club'}</button></div>
              </form>
            )}
            {activePage === 'regions' && (
              <div className="table-wrap"><table><thead><tr><th>Region</th><th>Region code</th><th>Clubs</th></tr></thead><tbody>
                {regions.map((region) => <tr key={region.id}><td><strong>{region.name}</strong></td><td>{region.region_code}</td><td>{clubs.filter((club) => club.region_id === region.id).length}</td></tr>)}
              </tbody></table></div>
            )}
            {(activePage === 'clubs' || activePage === 'leadership') && (
              <div className="club-list">{clubs.map((club) => <button className="club-row club-row-button" key={club.id} type="button" onClick={() => { setActivePage('dashboard'); void openClub(club) }}>
                <div className="club-avatar"><Building2 size={18} /></div><div className="club-name"><strong>{club.name}</strong><span>{club.club_code || 'Club code not assigned'}</span></div><span className="status-dot">{club.status}</span><ChevronRight size={18} />
              </button>)}</div>
            )}
            {activePage === 'members' && <div className="empty-state">Member management will be added in the next development milestone.</div>}
            {activePage === 'events' && <div className="empty-state">Event management will be added in the next development milestone.</div>}
            {activePage === 'finance' && <div className="empty-state">Finance management will be added in the next development milestone.</div>}
            {activePage === 'reports' && <div className="empty-state">Reports will be added in the next development milestone.</div>}
          </section>
        )}

        <footer>
          Vasavi Clubs Digital 360Â° Â· Community service project Â·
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