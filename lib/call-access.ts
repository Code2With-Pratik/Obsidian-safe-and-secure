export function isCallParticipant(
  session: { initiator_id: string; participants: string[] },
  userId: string
): boolean {
  return session.initiator_id === userId || session.participants.includes(userId);
}
