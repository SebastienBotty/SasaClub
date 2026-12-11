import { Icon } from "../../../../components/ui-icon";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { isDay, muscles } from "../../../../../lib/activity.ts";
import { auth } from "../../../../../lib/auth.ts";
import { listClubs } from "../../../../../lib/clubs.ts";
import { exerciseById } from "../../../../../lib/exercises.ts";
import { listPersonalExercises } from "../../../../../lib/personal-exercises.ts";
import { listVisibleWorkouts, readWorkout } from "../../../../../lib/workout-data.ts";
import { formatWorkoutTime, isPersonalExercise, workoutPath } from "../../../../../lib/workout.ts";
import { Header } from "../../../../components/account";
import { workoutDate, WorkoutExercisePanel, WorkoutSets } from "../../../../components/workout-details";

export default async function CompareWorkouts({ params, searchParams }: {
  params: Promise<{ member: string; day: string }>;
  searchParams: Promise<{ avec?: string }>;
}) {
  const { member, day } = await params;
  if (!isDay(day) || !member || member.length > 255) notFound();
  const session = await auth?.api.getSession({ headers: await headers() });
  if (!session) redirect("/");
  const viewer = session.user.id;
  const first = await readWorkout(viewer, member, day);
  if (!first) notFound();
  const { avec } = await searchParams;
  const [others, clubs] = await Promise.all([listVisibleWorkouts(viewer, member, day), listClubs(viewer)]);
  const chosen = others.find((item) => `${item.member}/${item.day}` === avec);
  const second = chosen ? await readWorkout(viewer, chosen.member, chosen.day) : null;
  const ids = second ? [...new Set([...first.workout.exercises, ...second.workout.exercises].map(({ id }) => id))] : [];
  const personal = ids.some(isPersonalExercise) ? await listPersonalExercises(viewer) : [];
  const personalById = new Map(personal.map((exercise) => [exercise.id, exercise]));
  return <>
    <Header user={session.user} clubs={clubs} />
    <main className="shell workout-page">
      <Link className="button secondary workout-back" href={workoutPath(member, day)}><Icon name="back" /> Retour à la séance</Link>
      <section className="panel workout-section">
        <h1>Comparer deux séances</h1>
        <p>{first.name} · {workoutDate(day)}</p>
        {others.length ? <form method="get">
          <label>Comparer avec
            <select name="avec" defaultValue={chosen ? avec : ""} required>
              <option value="">Choisir une séance</option>
              {others.map((item) => <option key={`${item.member}/${item.day}`} value={`${item.member}/${item.day}`}>
                {item.member === viewer ? "Moi" : item.name} · {workoutDate(item.day)}
              </option>)}
            </select>
          </label>
          <button className="button primary">Comparer</button>
        </form> : <p className="empty-ranking">Aucune autre séance détaillée accessible.</p>}
        {avec && !second && <p className="error" role="status">Cette séance ne peut pas être comparée.</p>}
      </section>
      {second && <>
        <div className="dashboard-grid workout-comparison">
          {[first, second].map((item) => <section className="panel workout-section" key={`${item.member}/${item.day}`}>
            <h2>{item.name}</h2>
            <p>{workoutDate(item.day)}</p>
            <p>{item.workout.muscles.map((key) => muscles[key]).join(" · ")}</p>
            {item.workout.duration !== undefined && <p>Durée · {formatWorkoutTime(item.workout.duration)}</p>}
          </section>)}
        </div>
        {ids.map((id) => <WorkoutExercisePanel name={(exerciseById.get(id) ?? personalById.get(id))?.name ?? id} key={id}>
          <div className="workout-comparison">
            {[first, second].map((item) => <div key={`${item.member}/${item.day}`}>
              <h3>{item.name} · {workoutDate(item.day)}</h3>
              <WorkoutSets exercise={item.workout.exercises.find((exercise) => exercise.id === id)} />
            </div>)}
          </div>
        </WorkoutExercisePanel>)}
      </>}
    </main>
  </>;
}
