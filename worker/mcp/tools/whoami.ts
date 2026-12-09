import { z } from "zod";
import { selectUserSchema } from "@server/schema/auth.schema";
import { defineTool } from "./define";

/** Who the token acts for, and what it may do. Every user gets this one. */
export const whoami = defineTool({
  name: "whoami",
  title: "Who am I",
  description: "The signed-in user this connection acts for, their roles, permissions and scopes.",
  inputSchema: z.object({}),
  outputSchema: z.object({
    userId: selectUserSchema.shape.id,
    email: selectUserSchema.shape.email,
    roles: z.array(z.string()),
    permissions: z.array(z.string()),
    authMethod: z.string(),
    scopes: z.array(z.string()),
  }),
  run: async (_args, { props }) => ({
    userId: props.userId,
    email: props.email,
    roles: props.roles,
    permissions: props.permissions,
    authMethod: props.authMethod,
    scopes: props.scopes,
  }),
});
