/**
 * Kontrak pulangan standard untuk semua Server Actions yang dipaparkan melalui borang UI.
 * Digunakan bersama `useActionState`, `InlineActionForm`, dan borang khusus.
 */
export type ActionResult = {
  error?: string;
  ok?: string;
  /** Cap masa untuk membezakan penghantaran berjaya berturut-turut. */
  ts?: number;
};
