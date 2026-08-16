import { Link } from 'react-router-dom'

const features = [
  ['Learning that feels connected', 'Courses can include text, images, audio, video, and writing practice for language and cultural learning.'],
  ['A stronger school community', 'Parents, teachers, students, members, and volunteers can participate in events, polls, and school conversations.'],
  ['Simple school operations', 'Administrators can manage academic years, classes, teachers, memberships, enrollments, and school calendars.'],
  ['One platform, many schools', 'Each Balalahari branch uses the same application while its users and data remain securely separated.']
]

export default function Landing() {
  return (
    <div className="public-page">
      <header className="public-nav container">
        <Link to="/" className="brand">
          <span className="brand-mark">B</span>
          <span><strong>Balalahari</strong><small>School Community</small></span>
        </Link>
        <nav><a href="#about">About</a><a href="#programs">Programs</a><a href="#community">Community</a></nav>
        <div className="nav-actions"><Link className="text-link" to="/login">Sign in</Link><Link className="button small" to="/register">Join your school</Link></div>
      </header>

      <main>
        <section className="hero container">
          <div className="hero-copy">
            <span className="eyebrow">Education • Culture • Community</span>
            <h1>Helping children learn, belong, and grow together.</h1>
            <p>Balalahari brings students, parents, teachers, and volunteers into one welcoming school community—supporting language learning, cultural connection, and meaningful participation.</p>
            <div className="hero-actions"><Link className="button" to="/register">Register with your school</Link><Link className="ghost-button" to="/login">Open school portal</Link></div>
            <div className="trust-row"><span>Community-led</span><span>Family-centered</span><span>Built for non-profit schools</span></div>
          </div>
          <div className="hero-panel">
            <span className="panel-label">This week at Balalahari</span>
            <h3>Level 1 Telugu</h3>
            <div className="schedule-line"><strong>Saturday</strong><span>9:00–10:30 AM</span></div>
            <div className="mini-card"><span>Lesson</span><strong>Telugu letters and sounds</strong><small>Video, listening, and writing practice</small></div>
            <div className="mini-card"><span>Community</span><strong>Welcome Day volunteers</strong><small>Food, registration, decorations, and activities</small></div>
          </div>
        </section>

        <section id="about" className="section container split-section">
          <div><span className="eyebrow">About Balalahari</span><h2>A place where education and community support each other.</h2></div>
          <div><p>Balalahari is a community-driven educational initiative created to help children build language skills, cultural understanding, confidence, and lasting relationships. We believe children learn best when teachers, parents, and community members work together.</p><p>Our school platform makes that collaboration easier by connecting classroom learning with family participation, volunteering, cultural events, communication, and shared school responsibilities.</p></div>
        </section>

        <section id="programs" className="section tinted-section">
          <div className="container">
            <span className="eyebrow">What we offer</span><h2>One connected experience for the whole school.</h2>
            <div className="feature-grid">{features.map(([title, text]) => <article className="feature-card" key={title}><span className="feature-dot"/><h3>{title}</h3><p>{text}</p></article>)}</div>
          </div>
        </section>

        <section id="community" className="section container community-callout">
          <div><span className="eyebrow">Our mission</span><h2>Preserve culture. Encourage learning. Strengthen community.</h2><p>We provide accessible tools that help every school organize learning and invite families to take an active role in the educational journey.</p></div>
          <div className="mission-list"><div><strong>Students</strong><span>Learn, practice, collaborate, and grow.</span></div><div><strong>Parents</strong><span>Support children and contribute to school life.</span></div><div><strong>Teachers</strong><span>Plan lessons, track progress, and stay connected.</span></div><div><strong>Volunteers</strong><span>Share time, skills, and care with the community.</span></div></div>
        </section>

        <section className="cta-band"><div className="container"><div><span className="eyebrow light">Ready to begin?</span><h2>Join your Balalahari school community.</h2></div><Link className="button light-button" to="/register">Create your account</Link></div></section>
      </main>
      <footer className="footer container"><div><strong>Balalahari School Community</strong><p>Learning with purpose. Growing through community.</p></div><div><span>About Us</span><span>Privacy</span><span>Terms</span><span>Contact</span></div><small>© 2026 Balalahari. All rights reserved.</small></footer>
    </div>
  )
}
