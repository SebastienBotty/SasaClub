import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { canEditDay, dayKey, isDay, muscles } from "../../../../lib/activity.ts";
import { auth } from "../../../../lib/auth.ts";
import { listClubs } from "../../../../lib/clubs.ts";
import { exerciseById } from "../../../../lib/exercises.ts";
import { readWorkout, workoutHistory } from "../../../../lib/workout-data.ts";
import { describeProgress, formatWorkoutTime, workoutEditorPath, workoutPath } from "../../../../lib/workout.ts";
import { Header } from "../../../components/account";
import { ExerciseDrawings, workoutDate, WorkoutSets } from "../../../components/workout-details";
import { ProfileBackButton } from "../../../components/profile-form";

export default async function WorkoutDetails({ params }: { params: Promise<{ member: string; day: string }> }) {
  const { member, day } = await params;
  if (!isDay(day) || !member || member.length > 255) notFound();
  const session = await auth?.api.getSession({ headers: await headers() });
  if (!session) redirect("/");
  const viewer = session.user.id;
  const [detail, clubs] = await Promise.all([readWorkout(viewer, member, day), listClubs(viewer)]);
  if (!detail) notFound();
  const { workout } = detail;
  const own = viewer === member;
  const previous = own ? (await workoutHistory(member, day)).previous : {};
  return <>
    <Header user={session.user} clubs={clubs} />
    <main className="shell workout-page">
      <div className="workout-actions">
        <ProfileBackButton fallbackHref={own ? "/profil" : "/"} />
        {own && canEditDay(day, dayKey()) && <Link className="button secondary" href={workoutEditorPath(day)}>Modifier le détail</Link>}
        <Link className="button primary" href={`${workoutPath(member, day)}/comparer`}>Comparer la séance</Link>
      </div>
      <section className="panel workout-heading">
        <div><h1>Séance de {detail.name}</h1><p>{workoutDate(day)}</p>
          <p>{workout.muscles.map((key) => muscles[key]).join(" · ")}</p></div>
        {workout.duration !== undefined && <p className="workout-duration">Durée · {formatWorkoutTime(workout.duration)}</p>}
      </section>
      {detail.comment && <p className="panel">{detail.comment}</p>}
      {workout.exercises.map((entry) => {
        const exercise = exerciseById.get(entry.id);
        const last = previous[entry.id];
        const progress = last && describeProgress(entry.sets, last.exercise.sets);
        return <section className="panel workout-section" key={entry.id}>
          <h2>{exercise?.name ?? entry.id}</h2>
          {exercise && <p className="empty-ranking">{exercise.equipment}</p>}
          {exercise && <ExerciseDrawings exercise={exercise} />}
          <WorkoutSets exercise={entry} />
          {progress && <p className="workout-reference">
            Écart sur la meilleure série face au {workoutDate(last.day)} · {progress}
          </p>}
        </section>;
      })}
    </main>
  </>;
}
