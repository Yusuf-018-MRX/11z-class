import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type"
};

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (request.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" }
    });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");

    if (!supabaseUrl || !serviceRoleKey || !anonKey) {
      throw new Error("Missing Supabase environment variables");
    }

    const authorization = request.headers.get("Authorization");
    if (!authorization) {
      throw new Error("Missing authorization header");
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authorization } }
    });
    const { data: authData, error: authError } = await userClient.auth.getUser();
    if (authError || !authData.user) {
      throw new Error("Invalid or expired session");
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: admin, error: adminError } = await adminClient
      .from("students")
      .select("id")
      .eq("auth_id", authData.user.id)
      .eq("role", "admin")
      .maybeSingle();

    if (adminError) throw adminError;
    if (!admin) throw new Error("Only administrators can create student accounts");

    const body = await request.json();
    const email = String(body.email || "").trim().toLowerCase();
    const username = String(body.username || "").trim();
    const password = String(body.password || "");

    if (!email) throw new Error("Email is required");
    if (!username) throw new Error("Username is required");
    if (password.length < 6) throw new Error("Password must be at least 6 characters");

    let authUser: { id: string } | null = null;
    const { data: createdUser, error: createError } =
      await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { username }
      });

    if (createError) {
      const duplicateMessage =
        `${createError.message || ""} ${createError.code || ""}`
          .toLowerCase();
      if (
        duplicateMessage.includes("already") &&
        duplicateMessage.includes("registered")
      ) {
        let existingPage = 1;
        while (!authUser && existingPage <= 10) {
          const { data: usersResult, error: usersError } =
            await adminClient.auth.admin.listUsers({
              page: existingPage,
              perPage: 100
            });
          if (usersError) throw usersError;
          authUser =
            usersResult.users.find(
              (user) => user.email?.toLowerCase() === email
            ) || null;
          if (usersResult.users.length < 100) break;
          existingPage += 1;
        }
        if (!authUser) throw createError;

        const { error: updateError } =
          await adminClient.auth.admin.updateUserById(authUser.id, {
            password,
            email_confirm: true,
            user_metadata: { username }
          });
        if (updateError) throw updateError;
      } else {
        throw createError;
      }
    } else {
      authUser = createdUser.user;
    }

    if (!authUser) throw new Error("Auth user was not created");

    const requestedRole = body.role === "admin"
      ? "admin"
      : body.role === "teacher"
        ? "teacher"
        : body.role === "representative"
          ? "representative"
        : "member";

    const profile = {
      full_name: String(body.full_name || "").trim(),
      username,
      email,
      role: requestedRole,
      nickname: String(body.nickname || "").trim(),
      note: String(body.note || "").trim(),
      avatar_url: String(body.avatar_url || ""),
      auth_id: authUser.id
    };

    const { data: student, error: insertError } = await adminClient
      .from("students")
      .insert(profile)
      .select("*")
      .single();

    if (insertError) {
      await adminClient.auth.admin.deleteUser(createdUser.user.id);
      throw insertError;
    }

    return new Response(JSON.stringify({ student }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" }
    });
  } catch (error) {
    let details = "Unknown error";
    if (error instanceof Error) {
      details = error.message;
    } else if (typeof error === "object" && error !== null) {
      const responseError = error as { message?: string; msg?: string };
      details = responseError.message || responseError.msg || JSON.stringify(error);
    } else if (error) {
      details = String(error);
    }

    return new Response(JSON.stringify({
      error: details || "Unknown error"
    }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" }
    });
  }
});
