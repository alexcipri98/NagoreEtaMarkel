import { FieldValue } from "firebase-admin/firestore";
import { requireUser } from "@/server/auth";
import { COL, getGuestInTx, getSettings } from "@/server/data";
import { adminDb } from "@/server/firebase-admin";
import { HttpError, route } from "@/server/http";

type Ctx = { params: Promise<{ id: string }> };

async function changeVote(request: Request, { params }: Ctx, add: boolean) {
  const { uid } = await requireUser(request);
  const { id } = await params;
  if (!/^[A-Za-z0-9]{1,64}$/.test(id)) throw new HttpError(400, "Anécdota no válida.");
  const db = adminDb();
  const settings = await getSettings(db);
  if (!settings.votingOpen) throw new HttpError(403, "Las votaciones están cerradas.");

  const anecdoteRef = db.collection(COL.anecdotes).doc(id);
  const voteRef = db.collection(COL.votes).doc(`${id}_${uid}`);
  const guestRef = db.collection(COL.guests).doc(uid);

  return db.runTransaction(async (tx) => {
    const [anecdote, vote] = await tx.getAll(anecdoteRef, voteRef);
    const guest = await getGuestInTx(tx, db, uid);
    if (add) {
      if (!anecdote.exists || anecdote.get("status") !== "published") throw new HttpError(404, "Esa anécdota ya no está disponible.");
      if (anecdote.get("authorId") === uid) throw new HttpError(403, "No vale votar tu propia anécdota.");
      if (vote.exists) return { voted: true, votesUsed: guest.votesUsed };
      if (guest.votesUsed >= settings.maxVotesPerGuest)
        throw new HttpError(409, `Ya has usado tus ${settings.maxVotesPerGuest} votos. Retira uno para apoyar otra anécdota.`);
      tx.create(voteRef, { anecdoteId: id, voterId: uid, createdAt: FieldValue.serverTimestamp() });
      tx.update(anecdoteRef, { voteCount: FieldValue.increment(1) });
      tx.update(guestRef, { votesUsed: FieldValue.increment(1), lastActiveAt: FieldValue.serverTimestamp() });
      return { voted: true, votesUsed: guest.votesUsed + 1 };
    }
    if (!vote.exists) return { voted: false, votesUsed: guest.votesUsed };
    tx.delete(voteRef);
    if (anecdote.exists) tx.update(anecdoteRef, { voteCount: FieldValue.increment(-1) });
    tx.update(guestRef, { votesUsed: FieldValue.increment(-1), lastActiveAt: FieldValue.serverTimestamp() });
    return { voted: false, votesUsed: Math.max(0, guest.votesUsed - 1) };
  });
}

export const POST = route<Ctx>((request, ctx) => changeVote(request, ctx, true));
export const DELETE = route<Ctx>((request, ctx) => changeVote(request, ctx, false));
