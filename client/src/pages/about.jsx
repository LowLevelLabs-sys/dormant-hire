const questions = [
    {
        title: "“Did I already apply here?”",
        answer: "Search your applications and find out in seconds.",
    },
    {
        title: "“Where is that application now?”",
        answer: "Each one has a clear status, from applied to offer.",
    },
    {
        title: "“How is my search going?”",
        answer: "Your dashboard shows the big picture.",
    },
    {
        title: "“What should I do next?”",
        answer: "Ask your AI assistant for recommendations based on your applications.",
    },
]

function About() {
    return (
        <main className="about">
            <h1 className="page-title">Job hunting is hard enough</h1>
            <p className="about-intro">
                Keeping track of it shouldn't be. We bring your applications together, so you can focus on
                landing the job.
            </p>

            <section className="about-section">
                <h2 className="section-title">How It Helps:</h2>
                <div className="about-grid">
                    {questions.map((question) => (
                        <article key={question.title} className="card">
                            <h3 className="card-title">{question.title}</h3>
                            <p className="card-text">{question.answer}</p>
                        </article>
                    ))}
                </div>
            </section>
        </main>
    )
}

export default About