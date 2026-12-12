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
import { ReturnLink } from "../../../../components/return-navigation";
import { ExerciseDrawings, workoutDate, WorkoutExercisePanel, WorkoutSets } from "../../../../components/workout-details";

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
  const sessions = second ? [first, second] : [];
  const exerciseCount = Math.max(0, ...sessions.map(({ workout }) => workout.exercises.length));
  const hasPersonal = sessions.some(({ workout }) => workout.exercises.some(({ id }) => isPersonalExercise(id)));
  const personal = hasPersonal ? await listPersonalExercises(viewer) : [];
  const personalById = new Map(personal.map((exercise) => [exercise.id, exercise]));
  return <>
    <Header user={session.user} clubs={clubs} />
    <main className="shell workout-page">
      <ReturnLink className="button secondary workout-back" href={workoutPath(member, day)}>Retour à la séance</ReturnLink>
      <section className="panel workout-section">
        <h1>Comparer deux séances</h1>
        <p>{first.name} · {workoutDate(day)}</p>
        {others.length ? <form method="get">
          <p id="comparison-help" className="empty-ranking">Les séances peuvent être comparées même si les muscles travaillés diffèrent.</p>
          <label>Comparer avec
            <select name="avec" defaultValue={chosen ? avec : ""} aria-describedby="comparison-help" required>
              <option value="">Choisir une séance</option>
              {others.map((item) => <option key={`${item.member}/${item.day}`} value={`${item.member}/${item.day}`}>
                {item.member === viewer ? "Moi" : item.name} · {workoutDate(item.day)} · {item.muscles.map((key) => muscles[key]).join(", ")}
              </option>)}
            </select>
          </label>
          <button className="button primary">Comparer</button>
        </form> : <p className="empty-ranking">Aucune autre séance détaillée accessible.</p>}
        {avec && !second && <p className="error" role="status">Cette séance ne peut pas être comparée.</p>}
      </section>
      {second && <>
        <div className="workout-comparison">
          {sessions.map((item) => <section className="panel workout-section" key={`${item.member}/${item.day}`}>
            <h2>{item.name}</h2>
            <p>{workoutDate(item.day)}</p>
            <p>{item.workout.muscles.map((key) => muscles[key]).join(" · ")}</p>
            {item.workout.duration !== undefined && <p>Durée · {formatWorkoutTime(item.workout.duration)}</p>}
          </section>)}
        </div>
        {!exerciseCount && <p className="panel empty-ranking">Aucun exercice visible dans ces séances.</p>}
        {Array.from({ length: exerciseCount }, (_, index) => <WorkoutExercisePanel name={`Exercice ${index + 1}`} key={index}>
          <div className="workout-comparison">
            {sessions.map((item) => {
              const entry = item.workout.exercises[index];
              const exercise = entry && (exerciseById.get(entry.id) ?? personalById.get(entry.id));
              const name = exercise?.name ?? entry?.id;
              return <article className="workout-comparison-exercise" key={`${item.member}/${item.day}`}>
                {name && <h3 title={name}>{name}</h3>}
                {exercise && <ExerciseDrawings exercise={exercise} />}
                <WorkoutSets exercise={entry} />
              </article>;
            })}
          </div>
        </WorkoutExercisePanel>)}
      </>}
    </main>
  </>;
}
