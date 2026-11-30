"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createInvitation } from "@/server/auth/service";
import { requireSession } from "@/server/auth/session";
import { assignAdvisor, revokeInvitation } from "@/server/services/staff";

export type InviteState = {
  link?: string;
  email?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
};

const inviteSchema = z
  .object({
    email: z.string().trim().toLowerCase().email("Zadejte platný e-mail."),
    role: z.enum(["poradce", "admin"]),
    organizationId: z.string().uuid().optional().or(z.literal("")),
  })
  .refine((v) => v.role !== "poradce" || !!v.organizationId, {
    path: ["organizationId"],
    message: "Vyberte poradenskou organizaci.",
  });

export async function inviteAction(_: InviteState, formData: FormData): Promise<InviteState> {
  const session = await requireSession({ roles: ["admin"] });
  const parsed = inviteSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return { fieldErrors };
  }
  try {
    const link = await createInvitation(session, {
      email: parsed.data.email,
      role: parsed.data.role,
      organizationId: parsed.data.role === "poradce" ? parsed.data.organizationId || null : null,
    });
    revalidatePath("/admin/pozvanky");
    return { link, email: parsed.data.email };
  } catch {
    return { error: "Pozvánku se nepodařilo vytvořit." };
  }
}

export async function revokeInvitationAction(formData: FormData) {
  const session = await requireSession({ roles: ["admin"] });
  await revokeInvitation(session, z.string().uuid().parse(formData.get("id")));
  revalidatePath("/admin/pozvanky");
}

export async function assignAdvisorAction(formData: FormData) {
  const session = await requireSession({ roles: ["admin"] });
  const data = z
    .object({ caseId: z.string().uuid(), advisorId: z.string().uuid() })
    .parse(Object.fromEntries(formData));
  await assignAdvisor(session, data.caseId, data.advisorId);
  revalidatePath("/admin/pripady");
}
