import { Link } from "react-router"
import useAuths from "../hooks/useAuth"

const features = [
    {
        title: "🤖 Get advice that fits",
        description: "Chat with an AI that knows your applications and helps you plan your next move.",
    },
    {
        title: "🗂️ Stay organized",
        description: "Every application in one place. No more scattered notes or forgotten tabs.",
    },
    {
        title: "📊 See where you stand",
        description: "Know what's applied, in interview, offered, or rejected at a glance.",
    },
]

function Home() {
    const { isAuthenticated, loading } = useAuths()

    return (
        <main className="home">
            <section className="hero">
                <h1 className="hero-title">Your job hunt, minus the chaos</h1>
                <p className="hero-text">
                    Track every application, see your progress, and decide what to do next with confidence.
                </p>

                <div className="hero-actions">
                    {!loading && (
                        <>
                            <Link to={isAuthenticated ? "/dashboard/me" : "/authenticate"} className="btn-primary">
                                {isAuthenticated ? "Go to Dashboard" : "Get Started"}
                            </Link>
                            <Link to="/about" className="btn-secondary">Learn More</Link>
                        </>
                    )}
                </div>
            </section>

            <section className="home-features">
                <h2 className="section-title">Less guessing, more progress</h2>
                <div className="home-grid">
                    {features.map((feature) => (
                        <article key={feature.title} className="card">
                            <h3 className="card-title">{feature.title}</h3>
                            <p className="card-text">{feature.description}</p>
                        </article>
                    ))}
                </div>
            </section>
        </main>
    )
}

export default Home