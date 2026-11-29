import Image from "next/image";

const TEAM = [
  { name: "Bryan Hu", initials: "BH", role: "Co-Founder", photo: null },
  {
    name: "Jun Jiang",
    initials: "JJ",
    role: "Co-Founder",
    photo: "/team/jun-jiang.jpg",
  },
  {
    name: "Nacho Nandish",
    initials: "NN",
    role: "Founding Developer",
    photo: null,
  },
  {
    name: "Yohaan Narayanan",
    initials: "YN",
    role: "Founding Developer",
    photo: null,
  },
] as const;

/** The people who make Billion, before the footer. */
export function Team() {
  return (
    <section
      className="team"
      id="team"
      data-ground="black"
      aria-labelledby="team-title"
    >
      <div className="team-words">
        <h2 id="team-title">Meet the team.</h2>
        <p>Building a clearer picture of what government is doing.</p>
      </div>
      <ul className="team-people">
        {TEAM.map((member) => (
          <li key={member.name}>
            <div className="team-portrait">
              {member.photo ? (
                <Image
                  src={member.photo}
                  alt={`Portrait of ${member.name}`}
                  fill
                  sizes="(max-width: 899px) 44vw, 300px"
                />
              ) : (
                <span aria-hidden="true">{member.initials}</span>
              )}
            </div>
            <h3>{member.name}</h3>
            <p>{member.role}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
