import { Icon } from "../components/ui-icon";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { auth } from "../../lib/auth.ts";
import { canEditDay, dayKey } from "../../lib/activity.ts";
import { listClubs } from "../../lib/clubs.ts";
import { exercises } from "../../lib/exercises.ts";
import { listPersonalExercises } from "../../lib/personal-exercises.ts";
import { readWorkout, workoutHistory } from "../../lib/workout-data.ts";
import { workoutMuscles } from "../../lib/workout.ts";
import { Header } from "../components/account";
import { WorkoutEditor } from "../components/workout-editor";

export default async function WorkoutPage({ searchParams }: {
  searchParams: Promise<{ jour?: string; muscles?: string }>;
}) {
  const session = await auth?.api.getSession({ headers: await headers() });
  if (!session) redirect("/");
  const { jour, muscles } = await searchParams;
  const today = dayKey();
  const day = jour ?? today;
  if (!canEditDay(day, today)) notFound();
  const user = session.user.id;
  const [clubs, published, history, personal] = await Promise.all([
    listClubs(user), readWorkout(user, user, day), workoutHistory(user, day), listPersonalExercises(user),
  ]);
  const requested = workoutMuscles(typeof muscles === "string" ? muscles.split(",") : []);
  const initial = published?.workout ?? { muscles: requested, exercises: [] };
  return <>
    <Header user={session.user} clubs={clubs} />
    <main className="shell workout-page">
      <Link href="/" className="button secondary workout-back"><Icon name="back" /> Mes groupes</Link>
      <WorkoutEditor key={day} user={user} day={day} initial={initial} comment={published?.comment ?? ""} history={history} catalog={[...exercises, ...personal]} />
    </main>
  </>;
}
