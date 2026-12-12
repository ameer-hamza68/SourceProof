// Run records in MongoDB plus an in-memory event bus for live streaming.
import { EventEmitter } from 'node:events';
import { ObjectId } from 'mongodb';
import { getDb } from './db.js';

const buses = new Map();

export async function createRun(input, userId) {
  const db = await getDb();
  const { insertedId } = await db.collection('runs').insertOne({
    userId: userId ? new ObjectId(userId) : null,
    input,
    status: 'running',
    events: [],
    credits: 0,
    createdAt: new Date(),
  });
  return insertedId.toString();
}

// The context passed through the pipeline: tracks credits and emits events.
export function makeCtx(runId, { onEvent, startSeq = 0 } = {}) {
  const bus = new EventEmitter();
  buses.set(runId, bus);
  const _id = new ObjectId(runId);
  let seq = startSeq; // continue numbering when a finished run is re-opened (e.g. "Find 10 more")
  const ctx = {
    runId,
    credits: 0,
    limit: Number(process.env.MAX_CREDITS_PER_RUN || 250),
    partial: null,
    writes: Promise.resolve(), // event writes run one after another so they are stored in order
    emit(e) {
      const ev = { ...e, seq: ++seq, at: Date.now() };
      onEvent?.(ev);
      bus.emit('event', ev);
      const credits = ctx.credits;
      ctx.writes = ctx.writes
        .then(() => getDb())
        .then((db) => db.collection('runs').updateOne({ _id }, { $push: { events: ev }, $set: { credits } }))
        .catch(() => {});
    },
    step(message) {
      ctx.emit({ type: 'step', message });
    },
  };
  return ctx;
}

export async function finishRun(ctx, status, result, error) {
  await ctx.writes;
  const db = await getDb();
  await db
    .collection('runs')
    .updateOne({ _id: new ObjectId(ctx.runId) }, { $set: { status, result, error, credits: ctx.credits, finishedAt: new Date() } });
  const bus = buses.get(ctx.runId);
  bus?.emit('done', { status, result, error });
  setTimeout(() => buses.delete(ctx.runId), 60_000);
}

export async function getRun(id) {
  if (!ObjectId.isValid(id)) return null;
  const db = await getDb();
  return db.collection('runs').findOne({ _id: new ObjectId(id) });
}

export function getBus(id) {
  return buses.get(id);
}
