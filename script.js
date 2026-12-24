/* =========================================
   11Z CLASS MEMORIES
   MAIN JAVASCRIPT
========================================= */

/* =========================================
   1. SUPABASE CONFIGURATION
========================================= */

const SUPABASE_URL = window.SUPABASE_CONFIG?.url || "";
const SUPABASE_ANON_KEY = window.SUPABASE_CONFIG?.anonKey || "";
const STORAGE_BUCKET = "media";
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
const DEFAULT_AVATAR = "assets/images/default-avatar.png";

let supabaseClient = null;

if (window.supabase && SUPABASE_URL && SUPABASE_ANON_KEY) {
    supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}

/* =========================================
   2. GLOBAL STATE
========================================= */

const state = {
    user: null,
    student: null,
    isGuest: false,
    isAdmin: false,

    students: [],
    teachers: [],
    posts: [],
    comments: [],
    likes: [],
    memories: [],
    awards: [],
    letters: [],
    themes: [],
    themeItems: [],
    settings: {},
    chatConversations: [],
    chatMessages: [],
    currentChatId: null,
    chatPresence: [],
    chatUnread: {},
    chatRealtime: null,
    chatTypingTimeout: null,
    callPeer: null,
    localCallStream: null,
    remoteCallStream: null,
    incomingCall: null,
    croppedFiles: {},
    imageCrop: null,

    currentPage: "home",
    currentProfileId: null,
    currentPostId: null,
    currentThemeId: null,
    randomMemoryId: null,
    lightboxPostIds: [],

    memoryFilter: "all",
    galleryFilter: "all",
    activeAdminTab: "students",
    language: "en",

    confirmCallback: null,
    uploadPreviewUrl: null,
    countdownTimer: null,
    snowInitialized: false
};

/* =========================================
   3. DOM & FORMAT HELPERS
========================================= */

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => document.querySelectorAll(selector);

function getElement(id) {
    return document.getElementById(id);
}

function setText(id, value) {
    const element = getElement(id);
    if (element) {
        element.textContent = value ?? "";
    }
}

function setImage(id, url) {
    const element = getElement(id);
    if (!element) return;
    element.src = url || DEFAULT_AVATAR;
    element.onerror = () => {
        if (!element.src.endsWith(DEFAULT_AVATAR)) {
            element.src = DEFAULT_AVATAR;
        }
    };
}

function showElement(element) {
    if (element) element.classList.remove("hidden");
}

function hideElement(element) {
    if (element) element.classList.add("hidden");
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        };
        return entities[char];
    });
}

function formatDate(date) {
    if (!date) return "Tarix qeyd edilməyib";
    const d = new Date(date);
    if (Number.isNaN(d.getTime())) return "Tarix qeyd edilməyib";
    return d.toLocaleDateString(state.language === "en" ? "en-GB" : "az-AZ", {
        day: "2-digit",
        month: "long",
        year: "numeric"
    });
}

function formatDateTime(date) {
    if (!date) return "";
    const d = new Date(date);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleString(state.language === "en" ? "en-GB" : "az-AZ", {
        day: "2-digit",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
}

function toDatetimeLocalValue(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function getStudentById(id) {
    if (!id) return null;
    return state.students.find((s) => s.id === id) || null;
}

function getTeacherById(id) {
    if (!id) return null;
    return state.teachers.find((t) => t.id === id) || null;
}

function getPostById(id) {
    if (!id) return null;
    return state.posts.find((p) => p.id === id) || null;
}

function getThemeById(id) {
    if (!id) return null;
    return state.themes.find((t) => t.id === id) || null;
}

function getVisiblePosts() {
    if (state.isGuest) {
        return state.posts.filter((p) => p.visibility === "public");
    }
    return state.posts;
}

function getVisibleThemes() {
    if (state.isGuest) {
        return state.themes.filter((t) => t.visibility === "public");
    }
    return state.themes;
}

function getPostLikes(postId) {
    return state.likes.filter((l) => l.post_id === postId);
}

function isPostLikedByMe(postId) {
    if (!state.student) return false;
    return state.likes.some(
        (l) => l.post_id === postId && l.student_id === state.student.id
    );
}

function getPostComments(postId) {
    return state.comments
        .filter((c) => c.post_id === postId)
        .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
}

function getPostThemeId(postId) {
    const rel = state.themeItems.find((item) => item.post_id === postId);
    return rel ? rel.theme_id : "";
}

function t(azText, enText) {
    return state.language === "en" ? enText : azText;
}

function openImageCrop(file, inputId, title, aspect = 16 / 10, outputWidth = 1200, outputHeight = 750) {
    if (!file || !file.type.startsWith("image/")) return;

    const cropUrl = URL.createObjectURL(file);
    state.imageCrop = {
        file,
        inputId,
        cropUrl,
        zoom: 1,
        panX: 0,
        panY: 0,
        aspect,
        outputWidth,
        outputHeight,
        naturalWidth: 0,
        naturalHeight: 0
    };

    setText("crop-modal-title", title);
    const stage = getElement("crop-stage");
    stage.style.aspectRatio = String(aspect);
    stage.style.height = "auto";

    const image = getElement("crop-image");
    image.onload = () => {
        state.imageCrop.naturalWidth = image.naturalWidth;
        state.imageCrop.naturalHeight = image.naturalHeight;
        renderImageCrop();
    };
    image.src = cropUrl;
    getElement("crop-zoom").value = "1";
    openModal("crop-modal");
}

function renderImageCrop() {
    const crop = state.imageCrop;
    if (!crop) return;
    const stage = getElement("crop-stage");
    const image = getElement("crop-image");
    const stageRect = stage.getBoundingClientRect();
    if (!stageRect.width) return;

    const baseScale = Math.max(
        stageRect.width / crop.naturalWidth,
        stageRect.height / crop.naturalHeight
    );
    const renderedWidth = crop.naturalWidth * baseScale * crop.zoom;
    const renderedHeight = crop.naturalHeight * baseScale * crop.zoom;
    const maxPanX = Math.max(0, (renderedWidth - stageRect.width) / 2);
    const maxPanY = Math.max(0, (renderedHeight - stageRect.height) / 2);
    crop.panX = Math.max(-maxPanX, Math.min(maxPanX, crop.panX));
    crop.panY = Math.max(-maxPanY, Math.min(maxPanY, crop.panY));

    image.style.width = `${renderedWidth}px`;
    image.style.height = `${renderedHeight}px`;
    image.style.left = `calc(50% + ${crop.panX}px)`;
    image.style.top = `calc(50% + ${crop.panY}px)`;
}

async function applyImageCrop() {
    const crop = state.imageCrop;
    if (!crop) return;

    const stage = getElement("crop-stage");
    const stageRect = stage.getBoundingClientRect();
    const baseScale = Math.max(
        stageRect.width / crop.naturalWidth,
        stageRect.height / crop.naturalHeight
    );
    const renderedWidth = crop.naturalWidth * baseScale * crop.zoom;
    const renderedHeight = crop.naturalHeight * baseScale * crop.zoom;
    const imageLeft = stageRect.width / 2 + crop.panX - renderedWidth / 2;
    const imageTop = stageRect.height / 2 + crop.panY - renderedHeight / 2;

    const sourceWidth = stageRect.width / (renderedWidth / crop.naturalWidth);
    const sourceHeight = stageRect.height / (renderedHeight / crop.naturalHeight);
    const sourceX = Math.max(0, Math.min(crop.naturalWidth - sourceWidth, -imageLeft / (renderedWidth / crop.naturalWidth)));
    const sourceY = Math.max(0, Math.min(crop.naturalHeight - sourceHeight, -imageTop / (renderedHeight / crop.naturalHeight)));

    const canvas = document.createElement("canvas");
    canvas.width = crop.outputWidth;
    canvas.height = crop.outputHeight;
    const context = canvas.getContext("2d");
    context.drawImage(
        getElement("crop-image"),
        sourceX,
        sourceY,
        sourceWidth,
        sourceHeight,
        0,
        0,
        canvas.width,
        canvas.height
    );

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
    if (!blob) return;

    const croppedFile = new File(
        [blob],
        crop.file.name.replace(/\.[^.]+$/, "") + "-cropped.jpg",
        { type: "image/jpeg" }
    );
    state.croppedFiles[crop.inputId] = croppedFile;
    closeModal("crop-modal");
    URL.revokeObjectURL(crop.cropUrl);
    state.imageCrop = null;
    showToast(t("Şəkil seçdiyiniz görünüşə kəsildi.", "Image cropped to your selected view."));
}

function setupImageCropEvents() {
    const cropConfigs = [
        ["theme-cover", "Crop theme image", 1, 1200, 1200],
        ["setting-home-image", "Crop home background", 16 / 10, 1600, 1000],
        ["edit-avatar", "Crop profile photo", 1, 512, 512],
        ["student-photo", "Crop profile photo", 1, 512, 512],
        ["teacher-photo-input", "Crop teacher photo", 1, 512, 512]
    ];

    cropConfigs.forEach(([inputId, title, aspect, width, height]) => {
        const input = getElement(inputId);
        if (!input) return;
        input.addEventListener("change", () => {
            const file = input.files?.[0];
            if (file) openImageCrop(file, inputId, title, aspect, width, height);
        });
    });

    const zoom = getElement("crop-zoom");
    if (zoom) {
        zoom.addEventListener("input", () => {
            if (state.imageCrop) {
                state.imageCrop.zoom = Number(zoom.value);
                renderImageCrop();
            }
        });
    }

    const stage = getElement("crop-stage");
    if (stage) {
        let dragging = false;
        let startX = 0;
        let startY = 0;
        let startPanX = 0;
        let startPanY = 0;
        stage.addEventListener("pointerdown", (event) => {
            if (!state.imageCrop) return;
            dragging = true;
            startX = event.clientX;
            startY = event.clientY;
            startPanX = state.imageCrop.panX;
            startPanY = state.imageCrop.panY;
            stage.classList.add("dragging");
            stage.setPointerCapture(event.pointerId);
        });
        stage.addEventListener("pointermove", (event) => {
            if (!dragging || !state.imageCrop) return;
            state.imageCrop.panX = startPanX + event.clientX - startX;
            state.imageCrop.panY = startPanY + event.clientY - startY;
            renderImageCrop();
        });
        stage.addEventListener("pointerup", () => {
            dragging = false;
            stage.classList.remove("dragging");
        });
        stage.addEventListener("pointercancel", () => {
            dragging = false;
            stage.classList.remove("dragging");
        });
    }

    const apply = getElement("crop-apply-btn");
    if (apply) apply.addEventListener("click", applyImageCrop);
}

function padTwo(num) {
    return String(Math.max(0, Math.floor(num))).padStart(2, "0");
}

function resetDataState() {
    state.students = [];
    state.teachers = [];
    state.posts = [];
    state.comments = [];
    state.likes = [];
    state.memories = [];
    state.awards = [];
    state.letters = [];
    state.themes = [];
    state.themeItems = [];
    state.settings = {};
    state.chatConversations = [];
    state.chatMessages = [];
    state.currentChatId = null;
    state.chatUnread = {};
    state.currentProfileId = null;
    state.currentPostId = null;
    state.currentThemeId = null;
    state.randomMemoryId = null;
    state.lightboxPostIds = [];
}

/* =========================================
   4. TOAST NOTIFICATIONS
========================================= */

function showToast(message, type = "success") {
    const container = getElement("toast-container");
    if (!container) return;

    const toast = document.createElement("div");
    toast.className = `toast ${type} toast-${type}`;
    toast.setAttribute("role", "status");
    toast.textContent = message;

    container.appendChild(toast);

    requestAnimationFrame(() => {
        toast.classList.add("show");
    });

    setTimeout(() => {
        toast.classList.remove("show");
        setTimeout(() => toast.remove(), 320);
    }, 3500);
}

/* =========================================
   5. LOADING SCREEN
========================================= */

function hideLoadingScreen() {
    const loading = getElement("loading-screen");
    if (!loading) return;

    loading.classList.add("loaded");
    setTimeout(() => {
        loading.classList.add("hidden");
        loading.style.display = "none";
    }, 550);
}

/* =========================================
   6. MODAL & CONFIRM SYSTEM
========================================= */

function openModal(id) {
    const modal = getElement(id);
    if (!modal) return;

    modal.classList.add("open", "active");
    document.body.classList.add("modal-open");
}

function closeModal(id) {
    const modal = getElement(id);
    if (!modal) return;

    modal.classList.remove("open", "active");

    if (!$(".modal.open, .modal.active")) {
        document.body.classList.remove("modal-open");
    }
}

function confirmAction(message, onConfirm) {
    setText("confirm-message", message);
    state.confirmCallback = onConfirm;
    openModal("confirm-modal");
}

function setupModalEvents() {
    $$("[data-close-modal]").forEach((element) => {
        element.addEventListener("click", () => {
            closeModal(element.dataset.closeModal);
        });
    });

    const cancelBtn = getElement("confirm-cancel");
    const acceptBtn = getElement("confirm-accept");

    if (cancelBtn) {
        cancelBtn.addEventListener("click", () => {
            state.confirmCallback = null;
            closeModal("confirm-modal");
        });
    }

    if (acceptBtn) {
        acceptBtn.addEventListener("click", async () => {
            const cb = state.confirmCallback;
            state.confirmCallback = null;
            closeModal("confirm-modal");
            if (typeof cb === "function") {
                await cb();
            }
        });
    }

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
            $$(".modal.open, .modal.active").forEach((modal) => {
                closeModal(modal.id);
            });
            return;
        }

        const postModal = getElement("post-modal");
        if (postModal && (postModal.classList.contains("open") || postModal.classList.contains("active"))) {
            if (event.target.tagName === "INPUT" || event.target.tagName === "TEXTAREA") return;
            if (event.key === "ArrowLeft") navigateLightbox(-1);
            if (event.key === "ArrowRight") navigateLightbox(1);
        }
    });
}

/* =========================================
   7. STORAGE UPLOAD HELPER
========================================= */

async function uploadMediaFile(file, folder = "posts") {
    if (!file) return null;
    if (!supabaseClient) {
        throw new Error(t("Supabase bağlantısı yoxdur.", "Supabase is not connected."));
    }

    const isVideo = file.type.startsWith("video/");
    const isImage = file.type.startsWith("image/");

    if (!isImage && !isVideo) {
        throw new Error(t("Yalnız şəkil və ya video faylı yükləyə bilərsiniz.", "Only image or video files are allowed."));
    }

    if (isImage && file.size > MAX_IMAGE_BYTES) {
        throw new Error(t("Şəkil ölçüsü maksimum 10 MB ola bilər.", "Image size cannot exceed 10 MB."));
    }

    if (isVideo && file.size > MAX_VIDEO_BYTES) {
        throw new Error(t("Video ölçüsü maksimum 50 MB ola bilər.", "Video size cannot exceed 50 MB."));
    }

    const ext = (file.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "");
    const uniqueName = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`;
    const filePath = `${folder}/${uniqueName}`;

    const { error } = await supabaseClient.storage
        .from(STORAGE_BUCKET)
        .upload(filePath, file, {
            cacheControl: "3600",
            upsert: false
        });

    if (error) {
        throw error;
    }

    const { data } = supabaseClient.storage
        .from(STORAGE_BUCKET)
        .getPublicUrl(filePath);

    return {
        url: data.publicUrl,
        type: isVideo ? "video" : "photo",
        path: filePath
    };
}

/* =========================================
   8. AUTHENTICATION & LOGOUT
========================================= */

async function resolveLoginEmail(usernameOrEmail) {
    const cleaned = usernameOrEmail.trim();
    if (cleaned.includes("@")) {
        return cleaned;
    }

    // 1) Təhlükəsiz RPC (supabase/schema.sql-dən)
    try {
        const { data, error } = await supabaseClient.rpc("get_login_email", {
            p_username: cleaned
        });
        if (!error) return data || null;
    } catch (_) {
        // RPC yoxdursa fallback aşağıda
    }

    // 2) Fallback: birbaşa students cədvəli (köhnə sxem üçün)
    const { data: student, error: studentError } = await supabaseClient
        .from("students")
        .select("email")
        .ilike("username", cleaned)
        .maybeSingle();

    if (studentError) throw studentError;
    return student?.email || null;
}

async function getFunctionErrorMessage(functionError) {
    if (!functionError) return "";

    const context = functionError.context;
    if (context) {
        const status = context.status ? `HTTP ${context.status}: ` : "";
        try {
            if (typeof context.clone === "function") {
                const response = context.clone();
                const contentType = response.headers?.get("content-type") || "";
                if (contentType.includes("application/json")) {
                    const body = await response.json();
                    if (body?.error) return `${status}${body.error}`;
                } else {
                    const text = await response.text();
                    if (text) return `${status}${text}`;
                }
            } else if (typeof context === "string") {
                return `${status}${context}`;
            } else if (context.error) {
                return `${status}${context.error}`;
            }
        } catch (_) {
            // Fall back to the client error message below.
        }
    }

    return functionError.message || "";
}

async function loginUser(username, password) {
    if (!supabaseClient) {
        showToast(
            t(
                "Supabase bağlantısı qurulmayıb. Əvvəlcə API məlumatlarını əlavə et.",
                "Supabase is not connected. Add API credentials first."
            ),
            "error"
        );
        return;
    }

    const submitBtn = $("#login-form button[type='submit']");
    if (submitBtn) submitBtn.disabled = true;

    try {
        const email = await resolveLoginEmail(username);
        if (!email) {
            showToast(
                t("İstifadəçi adı və ya şifrə yanlışdır.", "Invalid username or password."),
                "error"
            );
            return;
        }

        const { data, error } = await supabaseClient.auth.signInWithPassword({
            email,
            password
        });

        if (error) {
            console.error("Auth signIn error:", error);
            const msg = (error.message || "").toLowerCase();
            if (msg.includes("email not confirmed")) {
                showToast(
                    t(
                        "Email təsdiqlənməyib. Supabase Authentication → Users bölməsində 'Auto Confirm User' aktiv edin.",
                        "Email not confirmed. Confirm the user in Supabase Authentication → Users."
                    ),
                    "error"
                );
            } else if (msg.includes("invalid login credentials")) {
                showToast(
                    t("İstifadəçi adı/email və ya şifrə yanlışdır.", "Invalid username/email or password."),
                    "error"
                );
            } else {
                showToast(
                    `${t("Giriş xətası:", "Login error:")} ${error.message}`,
                    "error"
                );
            }
            return;
        }

        const { data: student, error: profileErr } = await supabaseClient
            .from("students")
            .select("*")
            .eq("auth_id", data.user.id)
            .maybeSingle();

        if (profileErr) {
            console.error("Profile lookup error:", profileErr);
            throw profileErr;
        }

        if (!student) {
            await supabaseClient.auth.signOut();
            showToast(
                t(
                    "Bu hesab üçün şagird profili tapılmadı. `students` cədvəlində `auth_id` bağlı deyil.",
                    "No student profile linked to this account (`auth_id` missing in `students`)."
                ),
                "error"
            );
            return;
        }

        state.user = data.user;
        state.student = student;
        state.isGuest = false;
        state.isAdmin =
            student.role === "admin" ||
            data.user.app_metadata?.role === "admin";

        await startApplication();
        showToast(
            t(
                `Xoş gəldin, ${student.full_name || student.username}!`,
                `Welcome, ${student.full_name || student.username}!`
            )
        );
    } catch (error) {
        console.error("Login error:", error);
        const code = error?.code || "";
        if (code === "42P01") {
            showToast(
                t(
                    "`students` cədvəli tapılmadı. Əvvəlcə supabase/schema.sql skriptini SQL Editor-da işə salın.",
                    "Table `students` not found. Run supabase/schema.sql in SQL Editor first."
                ),
                "error"
            );
        } else if (code === "42703") {
            showToast(
                t(
                    "`students` cədvəlində sütun çatışmır (`email` / `auth_id`). schema.sql-i yoxlayın.",
                    "Missing column in `students` table (`email` / `auth_id`). Check schema.sql."
                ),
                "error"
            );
        } else {
            showToast(
                `${t("Giriş zamanı xəta:", "Login error:")} ${error?.message || t("naməlum xəta", "unknown error")}`,
                "error"
            );
        }
    } finally {
        if (submitBtn) submitBtn.disabled = false;
    }
}

async function loginAsGuest() {
    state.user = null;
    state.student = null;
    state.isGuest = true;
    state.isAdmin = false;

    await startApplication();
    showToast(t("Qonaq rejiminə daxil oldunuz.", "Entered guest mode."), "warning");
}

async function logoutUser() {
    try {
        if (supabaseClient && !state.isGuest) {
            await supabaseClient.auth.signOut();
        }
    } catch (error) {
        console.error("Sign out error:", error);
    }

    if (state.countdownTimer) {
        clearInterval(state.countdownTimer);
        state.countdownTimer = null;
    }

    state.user = null;
    state.student = null;
    state.isGuest = false;
    state.isAdmin = false;
    state.currentPage = "home";
    resetDataState();

    const loginForm = getElement("login-form");
    if (loginForm) loginForm.reset();

    showElement(getElement("auth-page"));
    hideElement(getElement("app"));

    showToast(t("Hesabdan çıxış edildi.", "Signed out."));
}

function setupAuthentication() {
    const loginForm = getElement("login-form");
    const guestButton = getElement("guest-login-btn");
    const logoutButton = getElement("logout-btn");

    if (loginForm) {
        loginForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            const username = getElement("login-username").value.trim();
            const password = getElement("login-password").value;

            if (!username || !password) {
                showToast(t("Bütün xanaları doldurun.", "Please fill all fields."), "error");
                return;
            }

            await loginUser(username, password);
        });
    }

    if (guestButton) {
        guestButton.addEventListener("click", loginAsGuest);
    }

    if (logoutButton) {
        logoutButton.addEventListener("click", logoutUser);
    }
}

/* =========================================
   8B. CLASS CHAT
========================================= */

async function loadChatData() {
    if (state.isGuest || !state.student) return;

    await supabaseClient.rpc("ensure_current_user_in_group");

    const { data: memberships, error: membershipsError } = await supabaseClient
        .from("chat_members")
        .select("conversation_id, joined_at")
        .eq("student_id", state.student.id);

    if (membershipsError) {
        console.warn("Chat membership error:", membershipsError.message);
        return;
    }

    const conversationIds = (memberships || []).map((item) => item.conversation_id);
    if (!conversationIds.length) return;

    const { data: conversations, error: conversationsError } = await supabaseClient
        .from("chat_conversations")
        .select("*")
        .in("id", conversationIds)
        .order("updated_at", { ascending: false });

    if (conversationsError) {
        console.warn("Chat conversation error:", conversationsError.message);
        return;
    }

    state.chatConversations = conversations || [];

    const { data: members } = await supabaseClient
        .from("chat_members")
        .select("conversation_id, student_id")
        .in("conversation_id", conversationIds);

    for (const conversation of state.chatConversations) {
        conversation.memberIds = (members || [])
            .filter((item) => item.conversation_id === conversation.id)
            .map((item) => item.student_id);
    }

    const { data: presence } = await supabaseClient
        .from("chat_presence")
        .select("student_id,last_seen_at,typing_in");
    state.chatPresence = presence || [];

    const { data: receipts } = await supabaseClient
        .from("chat_read_receipts")
        .select("conversation_id,last_read_at")
        .eq("student_id", state.student.id);

    state.chatUnread = {};
    for (const conversation of state.chatConversations) {
        const receipt = (receipts || []).find((item) => item.conversation_id === conversation.id);
        const lastRead = receipt?.last_read_at || "1970-01-01T00:00:00Z";
        const { count } = await supabaseClient
            .from("chat_messages")
            .select("id", { count: "exact", head: true })
            .eq("conversation_id", conversation.id)
            .neq("sender_id", state.student.id)
            .gt("created_at", lastRead);
        state.chatUnread[conversation.id] = count || 0;
    }

    if (!state.currentChatId && state.chatConversations.length) {
        state.currentChatId = state.chatConversations.find((item) => item.kind === "group")?.id
            || state.chatConversations[0].id;
    }

    await loadChatMessages(state.currentChatId);
    renderChat();
    setupChatRealtime();
}

async function loadChatMessages(conversationId) {
    if (!conversationId) return;
    const { data, error } = await supabaseClient
        .from("chat_messages")
        .select("*")
        .eq("conversation_id", conversationId)
        .order("created_at", { ascending: true })
        .limit(300);
    if (!error) state.chatMessages = data || [];
}

function getChatConversationTitle(conversation) {
    if (conversation.kind === "group") return "11Z Class Group";
    const otherId = conversation.memberIds?.find((id) => id !== state.student?.id);
    return getStudentById(otherId)?.full_name || "Direct message";
}

function getChatConversationAvatar(conversation) {
    if (conversation.kind === "group") return "assets/images/class-background.jpg";
    const otherId = conversation.memberIds?.find((id) => id !== state.student?.id);
    return getStudentById(otherId)?.avatar_url || DEFAULT_AVATAR;
}

function renderChat() {
    const list = getElement("chat-conversation-list");
    if (!list) return;

    list.innerHTML = state.chatConversations
        .map((conversation) => `
            <button type="button" class="chat-conversation ${conversation.id === state.currentChatId ? "active" : ""}" data-chat-conversation="${escapeHTML(conversation.id)}">
                <img class="chat-avatar" src="${escapeHTML(getChatConversationAvatar(conversation))}" alt="" onerror="this.src='${DEFAULT_AVATAR}'">
                <span>
                    <span class="chat-conversation-name">${escapeHTML(getChatConversationTitle(conversation))}</span>
                    <span id="chat-preview-${escapeHTML(conversation.id)}" class="chat-conversation-preview">Open conversation</span>
                </span>
                ${state.chatUnread[conversation.id] ? `<span class="chat-unread">${state.chatUnread[conversation.id]}</span>` : ""}
            </button>
        `)
        .join("");

    const active = state.chatConversations.find((item) => item.id === state.currentChatId);
    if (active) {
        setText("chat-thread-title", getChatConversationTitle(active));
        const callBtn = getElement("chat-video-call-btn");
        if (callBtn) callBtn.hidden = active.kind !== "direct";
        if (active.kind === "group") {
            setText("chat-thread-status", "Everyone in the class");
        } else {
            const otherId = active.memberIds?.find((id) => id !== state.student?.id);
            const presence = state.chatPresence.find((item) => item.student_id === otherId);
            const typing = presence?.typing_in === active.id;
            const recentlySeen = presence
                ? Date.now() - new Date(presence.last_seen_at).getTime() < 120000
                : false;
            setText(
                "chat-thread-status",
                typing ? "Typing..." : recentlySeen ? "Online" : "Direct message"
            );
        }
    }

    renderChatMessages();
    updateChatUnreadBadge();
}

function renderChatMessages() {
    const container = getElement("chat-messages");
    if (!container) return;

    if (!state.chatMessages.length) {
        container.innerHTML = `<div class="empty-state"><p>No messages yet. Start the conversation.</p></div>`;
        return;
    }

    container.innerHTML = state.chatMessages
        .map((message) => {
            const author = getStudentById(message.sender_id);
            const mine = message.sender_id === state.student?.id;
            const media = message.media_url
                ? message.media_type === "video"
                    ? `<video class="chat-message-media" src="${escapeHTML(message.media_url)}" controls playsinline></video>`
                    : `<img class="chat-message-media" src="${escapeHTML(message.media_url)}" alt="Shared media" loading="lazy">`
                : "";
            return `
                <div class="chat-message ${mine ? "mine" : ""}">
                    ${mine ? "" : `<span class="chat-message-author">${escapeHTML(author?.full_name || "Member")}</span>`}
                    <div class="chat-message-bubble">
                        ${media}
                        ${message.content ? escapeHTML(message.content) : ""}
                    </div>
                    <span class="chat-message-time">${escapeHTML(formatDateTime(message.created_at))}</span>
                </div>
            `;
        })
        .join("");
    container.scrollTop = container.scrollHeight;
}

async function openChatConversation(conversationId) {
    state.currentChatId = conversationId;
    await loadChatMessages(conversationId);
    state.chatUnread[conversationId] = 0;
    renderChat();

    await supabaseClient
        .from("chat_read_receipts")
        .upsert({
            conversation_id: conversationId,
            student_id: state.student.id,
            last_read_at: new Date().toISOString()
        });
}

async function sendChatMessage() {
    if (!state.student || !state.currentChatId) return;
    const input = getElement("chat-input");
    const mediaInput = getElement("chat-media");
    const content = input.value.trim();
    const file = mediaInput.files?.[0];
    if (!content && !file) return;

    let mediaUrl = "";
    let mediaType = "";
    if (file) {
        if (file.size > (file.type.startsWith("video/") ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES)) {
            throw new Error(file.type.startsWith("video/")
                ? "Video size cannot exceed 50 MB."
                : "Image size cannot exceed 10 MB.");
        }
        const safeName = file.name.replace(/[^a-zA-Z0-9_.-]/g, "_");
        const path = `chat/${state.student.id}/${Date.now()}-${safeName}`;
        const { error: uploadError } = await supabaseClient.storage
            .from("chat-media")
            .upload(path, file, { cacheControl: "3600", upsert: false });
        if (uploadError) throw uploadError;
        const { data: publicUrl } = supabaseClient.storage
            .from("chat-media")
            .getPublicUrl(path);
        mediaUrl = publicUrl.publicUrl;
        mediaType = file.type.startsWith("video/") ? "video" : "photo";
    }

    const { data, error } = await supabaseClient
        .from("chat_messages")
        .insert({
            conversation_id: state.currentChatId,
            sender_id: state.student.id,
            content,
            media_url: mediaUrl,
            media_type: mediaType
        })
        .select("*")
        .single();

    if (error) throw error;
    state.chatMessages.push(data);
    input.value = "";
    mediaInput.value = "";
    await supabaseClient
        .from("chat_conversations")
        .update({ updated_at: new Date().toISOString() })
        .eq("id", state.currentChatId);
    renderChatMessages();
}

function updateChatUnreadBadge() {
    const total = Object.values(state.chatUnread).reduce((sum, count) => sum + (count || 0), 0);
    const badge = getElement("chat-nav-badge");
    if (!badge) return;
    badge.textContent = String(total);
    badge.classList.toggle("hidden", total === 0);
    document.title = total ? `(${total}) 11Z Class — Class Memories` : "11Z Class — Class Memories";
}

function setupChatRealtime() {
    if (!supabaseClient || state.chatRealtime) return;
    state.chatRealtime = supabaseClient
        .channel("class-chat-realtime")
        .on("postgres_changes", {
            event: "INSERT",
            schema: "public",
            table: "chat_messages"
        }, async (payload) => {
            const message = payload.new;
            if (message.sender_id === state.student?.id) return;
            if (message.conversation_id === state.currentChatId) {
                state.chatMessages.push(message);
                renderChatMessages();
                await openChatConversation(state.currentChatId);
            } else {
                state.chatUnread[message.conversation_id] =
                    (state.chatUnread[message.conversation_id] || 0) + 1;
                updateChatUnreadBadge();
            }
            if ("Notification" in window && Notification.permission === "granted" && document.hidden) {
                new Notification("New 11Z message", {
                    body: message.content || "Photo or video received"
                });
            }
        })
        .on("postgres_changes", {
            event: "*",
            schema: "public",
            table: "chat_presence"
        }, async (payload) => {
            const row = payload.new || payload.old;
            if (!row?.student_id) return;
            const index = state.chatPresence.findIndex((item) => item.student_id === row.student_id);
            if (index >= 0) state.chatPresence[index] = row;
            else state.chatPresence.push(row);
            renderChat();
        })
        .on("postgres_changes", {
            event: "INSERT",
            schema: "public",
            table: "chat_call_signals"
        }, async (payload) => {
            await handleCallSignal(payload.new);
        })
        .subscribe();
}

async function updateChatPresence() {
    if (!state.student) return;
    await supabaseClient
        .from("chat_presence")
        .upsert({
            student_id: state.student.id,
            last_seen_at: new Date().toISOString()
        });
}

async function updateChatTyping(typingIn) {
    if (!state.student) return;
    await supabaseClient
        .from("chat_presence")
        .upsert({
            student_id: state.student.id,
            last_seen_at: new Date().toISOString(),
            typing_in: typingIn
        });
}

function openChatContacts() {
    openModal("chat-contacts-modal");
    renderChatContacts("");
}

function renderChatContacts(query) {
    const list = getElement("chat-contact-list");
    if (!list) return;
    const q = query.trim().toLowerCase();
    list.innerHTML = state.students
        .filter((student) =>
            student.id !== state.student?.id &&
            (!q || (student.full_name || "").toLowerCase().includes(q) || (student.username || "").toLowerCase().includes(q))
        )
        .map((student) => `
            <button type="button" class="chat-contact" data-chat-direct="${escapeHTML(student.id)}">
                <img src="${escapeHTML(student.avatar_url || DEFAULT_AVATAR)}" alt="" onerror="this.src='${DEFAULT_AVATAR}'">
                <span>
                    <strong>${escapeHTML(student.full_name || student.username)}</strong>
                    <small>${escapeHTML(student.nickname || "Direct message")}</small>
                </span>
            </button>
        `)
        .join("");
}

async function openDirectChat(studentId) {
    const { data, error } = await supabaseClient.rpc("create_direct_chat", {
        p_other_student_id: studentId
    });
    if (error) throw error;
    closeModal("chat-contacts-modal");
    await loadChatData();
    if (data) await openChatConversation(data);
}

const callRtcConfig = {
    iceServers: [
        { urls: "stun:stun.l.google.com:19302" },
        { urls: "stun:stun1.l.google.com:19302" }
    ]
};

async function sendCallSignal(signalType, payload = {}, toStudentId = null) {
    if (!state.student || !state.currentChatId) return;
    const active = state.chatConversations.find((item) => item.id === state.currentChatId);
    if (!active) return;
    const recipientId = toStudentId
        || active.memberIds?.find((id) => id !== state.student.id);
    if (!recipientId) throw new Error("No direct-message participant found.");
    await supabaseClient.from("chat_call_signals").insert({
        conversation_id: state.currentChatId,
        from_student_id: state.student.id,
        to_student_id: recipientId,
        signal_type: signalType,
        payload
    });
}

function showCallOverlay(title, status) {
    setText("video-call-title", title);
    setText("video-call-status", status);
    showElement(getElement("video-call-overlay"));
}

async function startDirectVideoCall() {
    const active = state.chatConversations.find((item) => item.id === state.currentChatId);
    if (!active || active.kind !== "direct") {
        showToast("Open a direct message before starting a video call.", "warning");
        return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
        showToast("Video calls are not supported by this browser.", "error");
        return;
    }

    try {
        state.localCallStream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: true
        });
        getElement("video-call-local").srcObject = state.localCallStream;
        showCallOverlay(getChatConversationTitle(active), "Calling...");

        state.callPeer = new RTCPeerConnection(callRtcConfig);
        state.localCallStream.getTracks().forEach((track) => {
            state.callPeer.addTrack(track, state.localCallStream);
        });
        state.callPeer.ontrack = (event) => {
            getElement("video-call-remote").srcObject = event.streams[0];
            setText("video-call-status", "Connected");
        };
        state.callPeer.onicecandidate = (event) => {
            if (event.candidate) {
                sendCallSignal("ice", { candidate: event.candidate.toJSON() });
            }
        };

        await sendCallSignal("incoming", { type: "video" });
        const offer = await state.callPeer.createOffer();
        await state.callPeer.setLocalDescription(offer);
        await sendCallSignal("offer", { sdp: offer });
    } catch (error) {
        await endDirectVideoCall();
        showToast(error.message || "The camera or microphone could not be started.", "error");
    }
}

async function acceptDirectVideoCall() {
    const incoming = state.incomingCall;
    if (!incoming) return;

    try {
        state.localCallStream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: true
        });
        getElement("video-call-local").srcObject = state.localCallStream;
        state.callPeer = new RTCPeerConnection(callRtcConfig);
        state.localCallStream.getTracks().forEach((track) => {
            state.callPeer.addTrack(track, state.localCallStream);
        });
        state.callPeer.ontrack = (event) => {
            getElement("video-call-remote").srcObject = event.streams[0];
            setText("video-call-status", "Connected");
        };
        state.callPeer.onicecandidate = (event) => {
            if (event.candidate) {
                sendCallSignal("ice", { candidate: event.candidate.toJSON() }, incoming.from_student_id);
            }
        };

        await sendCallSignal("accept", {}, incoming.from_student_id);
        if (incoming.offer) {
            await state.callPeer.setRemoteDescription(incoming.offer);
            const answer = await state.callPeer.createAnswer();
            await state.callPeer.setLocalDescription(answer);
            await sendCallSignal("answer", { sdp: answer }, incoming.from_student_id);
        }
        hideElement(getElement("video-call-answer-btn"));
        setText("video-call-status", "Connecting");
    } catch (error) {
        await endDirectVideoCall();
        showToast(error.message || "The call could not be accepted.", "error");
    }
}

async function endDirectVideoCall() {
    if (state.currentChatId && state.callPeer) {
        const active = state.chatConversations.find((item) => item.id === state.currentChatId);
        const recipientId = active?.memberIds?.find((id) => id !== state.student?.id)
            || state.incomingCall?.from_student_id;
        if (recipientId) {
            await sendCallSignal("end", {}, recipientId).catch(() => {});
        }
    }
    if (state.localCallStream) {
        state.localCallStream.getTracks().forEach((track) => track.stop());
    }
    if (state.callPeer) state.callPeer.close();
    state.callPeer = null;
    state.localCallStream = null;
    state.incomingCall = null;
    getElement("video-call-local").srcObject = null;
    getElement("video-call-remote").srcObject = null;
    hideElement(getElement("video-call-overlay"));
    hideElement(getElement("video-call-answer-btn"));
}

async function handleCallSignal(signal) {
    if (signal.to_student_id !== state.student?.id) return;
    if (signal.from_student_id === state.student?.id) return;
    const sender = getStudentById(signal.from_student_id);

    if (signal.signal_type === "incoming") {
        state.incomingCall = {
            from_student_id: signal.from_student_id,
            conversation_id: signal.conversation_id,
            offer: null
        };
        state.currentChatId = signal.conversation_id;
        showCallOverlay(sender?.full_name || "Incoming caller", "Incoming video call");
        showElement(getElement("video-call-answer-btn"));
    } else if (signal.signal_type === "offer") {
        if (state.incomingCall) {
            state.incomingCall.offer = signal.payload.sdp;
        } else {
            state.incomingCall = {
                from_student_id: signal.from_student_id,
                conversation_id: signal.conversation_id,
                offer: signal.payload.sdp
            };
            showCallOverlay(sender?.full_name || "Incoming caller", "Incoming video call");
            showElement(getElement("video-call-answer-btn"));
        }
    } else if (signal.signal_type === "answer" && state.callPeer) {
        await state.callPeer.setRemoteDescription(signal.payload.sdp);
        setText("video-call-status", "Connected");
    } else if (signal.signal_type === "ice" && state.callPeer) {
        await state.callPeer.addIceCandidate(signal.payload.candidate);
    } else if (signal.signal_type === "end") {
        await endDirectVideoCall();
    }
}

function setupChatEvents() {
    document.addEventListener("click", async (event) => {
        const conversation = event.target.closest("[data-chat-conversation]");
        if (conversation) {
            await openChatConversation(conversation.dataset.chatConversation);
            return;
        }

        const direct = event.target.closest("[data-chat-direct]");
        if (direct) {
            try {
                await openDirectChat(direct.dataset.chatDirect);
            } catch (error) {
                showToast(error.message || "Could not open direct message.", "error");
            }
        }
    });

    const videoCallBtn = getElement("chat-video-call-btn");
    if (videoCallBtn) {
        videoCallBtn.addEventListener("click", startDirectVideoCall);
    }
    const answerBtn = getElement("video-call-answer-btn");
    if (answerBtn) {
        answerBtn.addEventListener("click", acceptDirectVideoCall);
    }
    const endBtn = getElement("video-call-end-btn");
    if (endBtn) {
        endBtn.addEventListener("click", endDirectVideoCall);
    }
    const muteBtn = getElement("video-mute-btn");
    if (muteBtn) {
        muteBtn.addEventListener("click", () => {
            if (!state.localCallStream) return;
            const audioTracks = state.localCallStream.getAudioTracks();
            if (!audioTracks.length) return;
            const enabled = !audioTracks[0].enabled;
            audioTracks.forEach((track) => { track.enabled = enabled; });
            muteBtn.textContent = enabled ? "🎤" : "🔇";
        });
    }
    const cameraBtn = getElement("video-camera-btn");
    if (cameraBtn) {
        cameraBtn.addEventListener("click", () => {
            if (!state.localCallStream) return;
            const videoTracks = state.localCallStream.getVideoTracks();
            if (!videoTracks.length) return;
            const enabled = !videoTracks[0].enabled;
            videoTracks.forEach((track) => { track.enabled = enabled; });
            cameraBtn.textContent = enabled ? "📷" : "🚫";
        });
    }

    const newMessageBtn = getElement("chat-new-message-btn");
    if (newMessageBtn) {
        newMessageBtn.addEventListener("click", openChatContacts);
    }

    const contactSearch = getElement("chat-contact-search");
    if (contactSearch) {
        contactSearch.addEventListener("input", () => renderChatContacts(contactSearch.value));
    }

    const chatForm = getElement("chat-form");
    if (chatForm) {
        chatForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            try {
                await sendChatMessage();
                await updateChatTyping(null);
            } catch (error) {
                showToast(error.message || "Message could not be sent.", "error");
            }
        });
    }

    const chatInput = getElement("chat-input");
    if (chatInput) {
        chatInput.addEventListener("input", () => {
            updateChatTyping(state.currentChatId);
            clearTimeout(state.chatTypingTimeout);
            state.chatTypingTimeout = setTimeout(
                () => updateChatTyping(null),
                1200
            );
        });
    }

    if ("Notification" in window && Notification.permission === "default") {
        Notification.requestPermission().catch(() => {});
    }

    updateChatPresence();
    setInterval(updateChatPresence, 30000);
}

/* =========================================
   9. DATA LOADING (PARALLEL)
========================================= */

async function safeSelect(table, orderColumn = "created_at", ascending = false) {
    if (!supabaseClient) return [];
    let query = supabaseClient.from(table).select("*");
    if (orderColumn) {
        query = query.order(orderColumn, { ascending });
    }
    const { data, error } = await query;
    if (error) {
        console.warn(`Error loading ${table}:`, error.message || error);
        return null;
    }
    return data || [];
}

async function loadStudents() {
    if (state.isGuest) {
        const pub = await safeSelect("students_public", "full_name", true);
        if (pub !== null) {
            state.students = pub;
            return;
        }
    }
    const full = await safeSelect("students", "full_name", true);
    state.students = full || [];
}

async function loadLetters() {
    if (state.isGuest) {
        state.letters = [];
        return;
    }
    const safe = await safeSelect("letters_safe", "open_at", true);
    if (safe !== null) {
        state.letters = safe;
        return;
    }
    const raw = await safeSelect("letters", "open_at", true);
    state.letters = raw || [];
}

async function loadAllData() {
    if (!supabaseClient) return;

    const [
        ,
        teachers,
        posts,
        comments,
        likes,
        memories,
        awards,
        ,
        themes,
        themeItems,
        settingsRows
    ] = await Promise.all([
        loadStudents(),
        safeSelect("teachers", "full_name", true),
        safeSelect("posts", "created_at", false),
        safeSelect("comments", "created_at", true),
        safeSelect("likes", "created_at", false),
        safeSelect("memories", "sort_order", true),
        safeSelect("awards", "created_at", false),
        loadLetters(),
        safeSelect("themes", "created_at", false),
        safeSelect("theme_items", "created_at", false),
        safeSelect("settings", null)
    ]);

    state.teachers = teachers || [];
    state.posts = posts || [];
    state.comments = comments || [];
    state.likes = likes || [];
    state.memories = memories || [];
    state.awards = awards || [];
    state.themes = themes || [];
    state.themeItems = themeItems || [];
    state.settings = Object.fromEntries(
        (settingsRows || []).map((item) => [item.key, item.value])
    );

    if (!state.isGuest && state.student) {
        const refreshed = getStudentById(state.student.id);
        if (refreshed) state.student = refreshed;
    }
}

/* =========================================
   10. APP START, HEADER & PERMISSIONS
========================================= */

async function startApplication() {
    hideElement(getElement("auth-page"));
    showElement(getElement("app"));

    await loadAllData();
    await loadChatData();

    updateHeader();
    setupRolePermissions();
    applyLanguage();
    renderAllPages();
    showPage("home");
    startCountdowns();
    initSnowEffect();
    hideLoadingScreen();
}

function updateHeader() {
    const profileBtn = getElement("profile-menu-btn");
    const avatar = getElement("header-avatar");
    if (!profileBtn) return;

    if (state.isGuest) {
        profileBtn.title = t("Qonaq rejimi", "Guest mode");
        profileBtn.innerHTML = `<span id="header-avatar">G</span>`;
        return;
    }

    const name = state.student?.full_name || state.student?.username || "U";
    profileBtn.title = name;

    if (state.student?.avatar_url) {
        const initial = escapeHTML(name.charAt(0).toUpperCase());
        profileBtn.innerHTML = `<img src="${escapeHTML(state.student.avatar_url)}" alt="${escapeHTML(name)}" onerror="this.parentElement.innerHTML='<span id=&quot;header-avatar&quot;>${initial}</span>';">`;
    } else if (avatar) {
        avatar.textContent = name.charAt(0).toUpperCase();
    } else {
        profileBtn.innerHTML = `<span id="header-avatar">${escapeHTML(name.charAt(0).toUpperCase())}</span>`;
    }
}

function setupRolePermissions() {
    const adminNavigation = document.querySelector('[data-page-link="admin"]');
    if (adminNavigation) {
        adminNavigation.style.display = state.isAdmin ? "" : "none";
    }
    const chatNavigation = document.querySelector('[data-page-link="chat"]');
    if (chatNavigation) {
        chatNavigation.style.display = state.isGuest ? "none" : "";
    }

    const letterForm = getElement("letter-form");
    const letterSubmit = letterForm ? letterForm.querySelector('button[type="submit"]') : null;
    if (letterSubmit) {
        letterSubmit.disabled = state.isGuest;
        letterSubmit.title = state.isGuest
            ? t("Məktub yazmaq üçün hesabla daxil olun.", "Sign in to write a letter.")
            : "";
    }
}

/* =========================================
   11. NAVIGATION
========================================= */

function setupNavigation() {
    document.addEventListener("click", (event) => {
        const link = event.target.closest("[data-page-link]");
        if (!link) return;

        event.preventDefault();
        const page = link.dataset.pageLink;

        if (page === "admin" && !state.isAdmin) {
            showToast(t("Bu səhifəyə giriş icazəniz yoxdur.", "Access denied."), "error");
            return;
        }

        if (page === "profile") {
            if (state.isGuest) {
                showToast(
                    t("Şəxsi profilə baxmaq üçün daxil olun.", "Sign in to view your profile."),
                    "warning"
                );
                return;
            }
            state.currentProfileId = state.student?.id || null;
            renderProfilePage(state.currentProfileId);
        }

        if (page === "themes") {
            renderThemesPage();
        }

        if (page === "admin") {
            renderAdminPage();
        }

        showPage(page);
    });

    const menuButton = getElement("mobile-menu-toggle");
    const navigation = getElement("main-nav");

    if (menuButton && navigation) {
        menuButton.addEventListener("click", () => {
            const isOpen = navigation.classList.toggle("open");
            navigation.classList.toggle("active", isOpen);
            menuButton.classList.toggle("active", isOpen);
        });
    }

    const dropdown = getElement("nav-themes-dropdown");
    const dropdownTrigger = getElement("themes-dropdown-trigger");
    if (dropdown && dropdownTrigger) {
        dropdownTrigger.addEventListener("click", (event) => {
            event.preventDefault();
            event.stopPropagation();
            const opened = dropdown.classList.toggle("open");
            dropdownTrigger.setAttribute("aria-expanded", String(opened));
        });

        document.addEventListener("click", (event) => {
            if (!dropdown.contains(event.target)) {
                dropdown.classList.remove("open");
                dropdownTrigger.setAttribute("aria-expanded", "false");
            }
        });
    }
}

function showPage(pageName) {
    const target = getElement(`page-${pageName}`);
    if (!target) return;

    if (pageName === "admin" && !state.isAdmin) {
        showToast(t("Admin icazəsi tələb olunur.", "Admin permission required."), "error");
        return;
    }

    $$(".page").forEach((page) => page.classList.remove("active"));
    target.classList.add("active");

    $$(".main-nav [data-page-link]").forEach((link) => {
        link.classList.toggle("active", link.dataset.pageLink === pageName);
    });

    state.currentPage = pageName;

    const navigation = getElement("main-nav");
    const menuButton = getElement("mobile-menu-toggle");
    if (navigation) navigation.classList.remove("open", "active");
    if (menuButton) menuButton.classList.remove("active");

    const dropdown = getElement("nav-themes-dropdown");
    if (dropdown) dropdown.classList.remove("open");

    window.scrollTo({ top: 0, behavior: "smooth" });
}

/* =========================================
   12. MASTER RENDER
========================================= */

function renderAllPages() {
    applySettings();
    renderHomePage();
    renderMembersPage();
    renderMemoriesPage();
    renderGalleryPage();
    renderThemesDropdown();
    renderThemesPage();
    if (state.currentThemeId) {
        renderThemeDetailPage(state.currentThemeId);
    }
    if (!state.isGuest && state.student) {
        renderProfilePage(state.currentProfileId || state.student.id);
    }
    renderLettersPage();
    updateCountdowns();
    if (state.isAdmin) {
        renderAdminPage();
    }
}

function applySettings() {
    const className = state.settings.class_name || "11Z";
    const estYear = state.settings.est_year || "2024";

    document.title = `${className} Class — ${t("Sinif Xatirələri", "Class Memories")}`;
    setText("hero-est-year", `EST. ${estYear}`);
    setText("hero-class-subtitle", `${className} CLASS MEMORIES`);

    const heroLabel = $(".hero-label");
    if (heroLabel) heroLabel.textContent = `${className} · OUR STORY`;

    const brandSpan = $(".brand span:last-child");
    if (brandSpan) brandSpan.textContent = className;

    const homeHero = $(".home-hero");
    if (homeHero && state.settings.home_image) {
        homeHero.style.backgroundImage = `linear-gradient(90deg, rgba(5, 34, 25, 0.85), rgba(5, 34, 25, 0.32)), url("${state.settings.home_image}")`;
    }
}

/* =========================================
   13. HOME PAGE
========================================= */

function renderHomePage() {
    renderRandomMemory();
    renderSpecialMembers();
    renderHomeStudents();
    renderStatistics();
    renderTimeline();
    renderAwards();
}

function renderRandomMemory(forceNew = false) {
    const container = getElement("random-memory-container");
    if (!container) return;

    const posts = getVisiblePosts();
    if (!posts.length) {
        container.innerHTML = `
            <div class="empty-state">
                <span>✧</span>
                <p>${t("Hələ xatirə yoxdur.", "No memories yet.")}</p>
            </div>
        `;
        return;
    }

    let pool = posts;
    if (forceNew && posts.length > 1 && state.randomMemoryId) {
        pool = posts.filter((p) => p.id !== state.randomMemoryId);
    }

    const picked =
        !forceNew && state.randomMemoryId
            ? getPostById(state.randomMemoryId) || pool[Math.floor(Math.random() * pool.length)]
            : pool[Math.floor(Math.random() * pool.length)];

    state.randomMemoryId = picked.id;
    const author = getStudentById(picked.author_id);

    const mediaHTML =
        picked.media_type === "video"
            ? `<video src="${escapeHTML(picked.media_url)}" muted playsinline preload="metadata"></video>`
            : `<img src="${escapeHTML(picked.media_url)}" alt="${escapeHTML(picked.caption || "Xatirə")}" loading="lazy">`;

    container.innerHTML = `
        <div class="random-memory-content">
            <div class="random-memory-image">
                ${mediaHTML}
            </div>
            <div class="random-memory-info">
                <h3>${escapeHTML(author?.full_name || t("Sinif üzvü", "Class member"))}</h3>
                <p>${escapeHTML(picked.caption || t("Sözsüz gözəl bir an...", "A beautiful moment..."))}</p>
                <div class="random-memory-meta">
                    ${escapeHTML(formatDate(picked.created_at))}
                </div>
                <button type="button" class="text-button" data-open-post="${escapeHTML(picked.id)}">
                    ${t("Xatirəyə bax ↗", "View memory ↗")}
                </button>
            </div>
        </div>
    `;
}

function renderSpecialMembers() {
    // Class teacher
    const teacher =
        getTeacherById(state.settings.class_teacher_id) ||
        state.teachers[0] ||
        null;

    if (teacher) {
        setImage("teacher-photo", teacher.photo_url);
        setText("teacher-name", teacher.full_name);
        setText("teacher-subject", teacher.subject || t("Sinif rəhbəri", "Class teacher"));
        setText("teacher-description", teacher.description || "");
    } else {
        setImage("teacher-photo", DEFAULT_AVATAR);
        setText("teacher-name", t("Təyin edilməyib", "Not assigned"));
        setText("teacher-subject", t("Sinif rəhbəri admin paneldən əlavə ediləcək.", "Class teacher will be assigned by admin."));
        setText("teacher-description", "");
    }

    // Class representative
    const rep = getStudentById(state.settings.representative_id) || null;
    if (rep) {
        setImage("representative-photo", rep.avatar_url);
        setText("representative-name", rep.full_name);
        setText("representative-nickname", rep.nickname ? `“${rep.nickname}”` : "");
        setText("representative-description", rep.note || rep.bio || "");
    } else {
        setImage("representative-photo", DEFAULT_AVATAR);
        setText("representative-name", t("Təyin edilməyib", "Not assigned"));
        setText("representative-nickname", "");
        setText("representative-description", t("Admin paneldən seçilə bilər.", "Can be assigned in admin settings."));
    }

    // Admin card
    const admin = state.students.find((s) => s.role === "admin") || null;
    if (admin) {
        setImage("admin-photo", admin.avatar_url);
        setText("admin-name", admin.full_name);
        setText("admin-description", admin.note || admin.bio || t("Saytın idarəçisi.", "Website administrator."));
    } else {
        setImage("admin-photo", DEFAULT_AVATAR);
        setText("admin-name", t("Administrator", "Administrator"));
        setText("admin-description", t("Saytın idarəçisi.", "Website administrator."));
    }
}

function renderHomeStudents(query = "") {
    const list = getElement("students-list");
    if (!list) return;

    const q = query.trim().toLowerCase();
    const filtered = state.students.filter((s) => {
        if (!q) return true;
        return (
            (s.full_name || "").toLowerCase().includes(q) ||
            (s.nickname || "").toLowerCase().includes(q) ||
            (s.username || "").toLowerCase().includes(q)
        );
    });

    setText(
        "student-total",
        `${filtered.length} ${t("şagird", filtered.length === 1 ? "student" : "students")}`
    );

    if (!filtered.length) {
        list.innerHTML = `
            <div class="empty-state">
                <span>✧</span>
                <p>${q ? t("Axtarışa uyğun şagird tapılmadı.", "No students matched your search.") : t("Hələ şagird əlavə edilməyib.", "No students added yet.")}</p>
            </div>
        `;
        return;
    }

    list.innerHTML = filtered
        .map(
            (s, index) => `
            <div class="student-row" data-open-profile="${escapeHTML(s.id)}">
                <div class="student-row-image">
                    <img src="${escapeHTML(s.avatar_url || DEFAULT_AVATAR)}" alt="${escapeHTML(s.full_name)}" loading="lazy" onerror="this.src='${DEFAULT_AVATAR}'">
                </div>
                <div class="student-row-info">
                    <h3>${escapeHTML(s.full_name)}</h3>
                    ${s.nickname ? `<div class="student-nickname">${escapeHTML(s.nickname)}</div>` : ""}
                    <p class="${s.note || s.bio ? "" : "student-row-note-empty"}">${escapeHTML(s.note || s.bio || t("Profilə baxmaq üçün klikləyin.", "Click to view profile."))}</p>
                </div>
                <div class="student-row-number">${padTwo(index + 1)}</div>
            </div>
        `
        )
        .join("");
}

function renderStatistics() {
    const visiblePosts = getVisiblePosts();
    setText("stat-students", state.students.length);
    setText("stat-photos", visiblePosts.filter((p) => p.media_type !== "video").length);
    setText("stat-videos", visiblePosts.filter((p) => p.media_type === "video").length);
    setText("stat-memories", state.memories.length);
    setText("stat-comments", state.comments.length);
    setText("stat-letters", state.letters.length);
}

function renderTimeline() {
    const container = getElement("journey-timeline");
    if (!container) return;

    if (!state.memories.length) {
        container.innerHTML = `
            <div class="empty-state">
                <p>${t("Hələ tarixçə əlavə edilməyib.", "No timeline events added yet.")}</p>
            </div>
        `;
        return;
    }

    const sorted = [...state.memories].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
    container.innerHTML = sorted
        .map(
            (m) => `
            <div class="timeline-item">
                <span class="timeline-year">${escapeHTML(m.year_label)}</span>
                <h3>${escapeHTML(m.title)}</h3>
                <p>${escapeHTML(m.description || "")}</p>
            </div>
        `
        )
        .join("");
}

function renderAwards() {
    const container = getElement("awards-container");
    if (!container) return;

    if (!state.awards.length) {
        container.innerHTML = `
            <div class="empty-state">
                <p>${t("Hələ mükafat yoxdur.", "No awards yet.")}</p>
            </div>
        `;
        return;
    }

    container.innerHTML = state.awards
        .map(
            (a) => `
            <div class="award-card">
                <div class="award-icon">${escapeHTML(a.icon || "🏆")}</div>
                <h3>${escapeHTML(a.title)}</h3>
                <p>${escapeHTML(a.description || "")}</p>
            </div>
        `
        )
        .join("");
}

/* =========================================
   14. MEMBERS PAGE
========================================= */

function renderMembersPage(query = "") {
    const grid = getElement("members-grid");
    if (!grid) return;

    const q = query.trim().toLowerCase();
    const filtered = state.students.filter((s) => {
        if (!q) return true;
        return (
            (s.full_name || "").toLowerCase().includes(q) ||
            (s.nickname || "").toLowerCase().includes(q) ||
            (s.username || "").toLowerCase().includes(q)
        );
    });

    setText(
        "members-count",
        `${filtered.length} ${t("nəfər", filtered.length === 1 ? "member" : "members")}`
    );

    if (!filtered.length) {
        grid.innerHTML = `
            <div class="empty-state">
                <span>✧</span>
                <p>${t("Şagird tapılmadı.", "No students found.")}</p>
            </div>
        `;
        return;
    }

    grid.innerHTML = filtered
        .map(
            (s) => `
            <div class="member-card" data-open-profile="${escapeHTML(s.id)}">
                <div class="member-card-image">
                    <img src="${escapeHTML(s.avatar_url || DEFAULT_AVATAR)}" alt="${escapeHTML(s.full_name)}" loading="lazy" onerror="this.src='${DEFAULT_AVATAR}'">
                </div>
                <div>
                    <h3>${escapeHTML(s.full_name)}</h3>
                    ${s.nickname ? `<p class="member-nickname">${escapeHTML(s.nickname)}</p>` : ""}
                    <p>${escapeHTML(s.note || s.bio || "")}</p>
                </div>
            </div>
        `
        )
        .join("");
}

/* =========================================
   15. MEMORIES FEED PAGE
========================================= */

function renderMemoriesPage() {
    const feed = getElement("memories-feed");
    if (!feed) return;

    let posts = getVisiblePosts();
    if (state.memoryFilter !== "all") {
        posts = posts.filter((p) => (p.media_type || "photo") === state.memoryFilter);
    }

    if (!posts.length) {
        feed.innerHTML = `
            <div class="empty-state">
                <span>✧</span>
                <p>${t("Bu kateqoriyada hələ paylaşım yoxdur.", "No posts in this category yet.")}</p>
            </div>
        `;
        return;
    }

    const idsList = posts.map((p) => p.id);

    feed.innerHTML = posts
        .map((post) => {
            const author = getStudentById(post.author_id);
            const likesCount = getPostLikes(post.id).length;
            const liked = isPostLikedByMe(post.id);
            const commentsCount = getPostComments(post.id).length;
            const canManage =
                !state.isGuest &&
                (state.isAdmin || (state.student && post.author_id === state.student.id));

            const mediaHTML =
                post.media_type === "video"
                    ? `<video src="${escapeHTML(post.media_url)}" controls playsinline preload="metadata"></video>`
                    : `<img src="${escapeHTML(post.media_url)}" alt="${escapeHTML(post.caption || "Xatirə")}" loading="lazy">`;

            return `
                <article class="memory-post">
                    <div class="post-header">
                        <div class="post-avatar">
                            <img src="${escapeHTML(author?.avatar_url || DEFAULT_AVATAR)}" alt="${escapeHTML(author?.full_name || "Üzv")}" onerror="this.src='${DEFAULT_AVATAR}'">
                        </div>
                        <div class="post-author">
                            <button type="button" class="post-author-btn" data-open-profile="${escapeHTML(author?.id || "")}">
                                ${escapeHTML(author?.full_name || t("Sinif üzvü", "Class member"))}
                            </button>
                            <br>
                            <span>${escapeHTML(author?.nickname || "")}</span>
                        </div>
                        <span class="post-visibility">${post.visibility === "private" ? "PRIVATE" : "PUBLIC"}</span>
                        ${
                            canManage
                                ? `
                                <div class="post-owner-actions">
                                    <button type="button" class="post-owner-btn" data-edit-post="${escapeHTML(post.id)}">${t("Düzəlt", "Edit")}</button>
                                    <button type="button" class="post-owner-btn delete" data-delete-post="${escapeHTML(post.id)}">${t("Sil", "Delete")}</button>
                                </div>`
                                : ""
                        }
                    </div>
                    <div class="post-media" data-open-post="${escapeHTML(post.id)}" data-lightbox-scope="${escapeHTML(JSON.stringify(idsList))}">
                        ${mediaHTML}
                    </div>
                    ${post.caption ? `<div class="post-caption">${escapeHTML(post.caption)}</div>` : ""}
                    <div class="post-actions">
                        <button type="button" class="post-action ${liked ? "liked" : ""}" data-toggle-like="${escapeHTML(post.id)}">
                            ${liked ? "♥" : "♡"} <span>${likesCount}</span>
                        </button>
                        <button type="button" class="post-action" data-open-post="${escapeHTML(post.id)}" data-lightbox-scope="${escapeHTML(JSON.stringify(idsList))}">
                            💬 <span>${commentsCount}</span>
                        </button>
                        <span class="post-date">${escapeHTML(formatDate(post.created_at))}</span>
                    </div>
                </article>
            `;
        })
        .join("");
}

/* =========================================
   16. GALLERY PAGE
========================================= */

function renderGalleryPage() {
    const grid = getElement("gallery-grid");
    if (!grid) return;

    let posts = getVisiblePosts();
    if (state.galleryFilter !== "all") {
        posts = posts.filter((p) => (p.media_type || "photo") === state.galleryFilter);
    }

    if (!posts.length) {
        grid.innerHTML = `
            <div class="empty-state">
                <span>▧</span>
                <p>${t("Qalereya hələ boşdur.", "Gallery is empty.")}</p>
            </div>
        `;
        return;
    }

    const idsList = posts.map((p) => p.id);

    grid.innerHTML = posts
        .map((post) => {
            const author = getStudentById(post.author_id);
            const mediaHTML =
                post.media_type === "video"
                    ? `<video src="${escapeHTML(post.media_url)}" muted playsinline preload="metadata"></video><span class="gallery-video-badge">▶</span>`
                    : `<img src="${escapeHTML(post.media_url)}" alt="${escapeHTML(post.caption || "Foto")}" loading="lazy">`;

            return `
                <div class="gallery-item" data-open-post="${escapeHTML(post.id)}" data-lightbox-scope="${escapeHTML(JSON.stringify(idsList))}">
                    ${mediaHTML}
                    <div class="gallery-item-overlay">
                        <div>
                            <strong>${escapeHTML(author?.full_name || "")}</strong>
                            <p style="font-size:11px;opacity:0.8;">${escapeHTML((post.caption || "").slice(0, 70))}</p>
                        </div>
                    </div>
                </div>
            `;
        })
        .join("");
}

/* =========================================
   17. POST DETAILS, LIGHTBOX, LIKES & COMMENTS
========================================= */

function openPostDetail(postId, scopeIds = null) {
    const post = getPostById(postId);
    if (!post) return;

    if (post.visibility === "private" && state.isGuest) {
        showToast(t("Bu paylaşımı görmək üçün daxil olun.", "Sign in to view this post."), "warning");
        return;
    }

    if (Array.isArray(scopeIds) && scopeIds.length) {
        state.lightboxPostIds = scopeIds;
    } else if (!state.lightboxPostIds.includes(postId)) {
        state.lightboxPostIds = getVisiblePosts().map((p) => p.id);
    }

    state.currentPostId = postId;
    renderPostDetailModal(post);
    openModal("post-modal");
}

function navigateLightbox(step) {
    const ids = state.lightboxPostIds;
    if (!ids || ids.length < 2) return;
    const idx = ids.indexOf(state.currentPostId);
    if (idx === -1) return;
    const nextIdx = (idx + step + ids.length) % ids.length;
    const nextPost = getPostById(ids[nextIdx]);
    if (!nextPost) return;
    state.currentPostId = nextPost.id;
    renderPostDetailModal(nextPost);
}

function renderPostDetailModal(post) {
    const container = getElement("post-detail-content");
    if (!container) return;

    const author = getStudentById(post.author_id);
    const comments = getPostComments(post.id);
    const likesCount = getPostLikes(post.id).length;
    const liked = isPostLikedByMe(post.id);
    const hasNav = state.lightboxPostIds.length > 1;
    const canManage =
        !state.isGuest &&
        (state.isAdmin || (state.student && post.author_id === state.student.id));

    const mediaHTML =
        post.media_type === "video"
            ? `<video src="${escapeHTML(post.media_url)}" controls playsinline></video>`
            : `<img src="${escapeHTML(post.media_url)}" alt="${escapeHTML(post.caption || "Paylaşım")}">`;

    const commentsHTML = comments.length
        ? comments
              .map((c) => {
                  const cAuthor = getStudentById(c.author_id);
                  const canDeleteComment =
                      !state.isGuest &&
                      (state.isAdmin || (state.student && c.author_id === state.student.id));
                  return `
                      <div class="comment-item">
                          <img src="${escapeHTML(cAuthor?.avatar_url || DEFAULT_AVATAR)}" alt="${escapeHTML(cAuthor?.full_name || "Üzv")}" onerror="this.src='${DEFAULT_AVATAR}'">
                          <div class="comment-content">
                              <strong>${escapeHTML(cAuthor?.full_name || t("Sinif üzvü", "Class member"))}</strong>
                              <p>${escapeHTML(c.content)}</p>
                              <small>${escapeHTML(formatDateTime(c.created_at))}</small>
                          </div>
                          ${
                              canDeleteComment
                                  ? `<button type="button" class="comment-delete-btn" data-delete-comment="${escapeHTML(c.id)}" title="${t("Şərhi sil", "Delete comment")}">×</button>`
                                  : ""
                          }
                      </div>
                  `;
              })
              .join("")
        : `<p style="font-size:12px;color:var(--text-muted);padding:12px 0;">${t("Hələ şərh yoxdur. İlk şərhi siz yazın!", "No comments yet.")}</p>`;

    container.innerHTML = `
        <div class="post-detail-layout">
            <div class="post-detail-media">
                ${hasNav ? `<button type="button" class="lightbox-nav-btn prev" id="lightbox-prev" aria-label="Əvvəlki">‹</button>` : ""}
                ${mediaHTML}
                ${hasNav ? `<button type="button" class="lightbox-nav-btn next" id="lightbox-next" aria-label="Növbəti">›</button>` : ""}
            </div>
            <div class="post-detail-sidebar">
                <div class="post-header" style="padding:0 0 14px;border-bottom:1px solid var(--border);">
                    <div class="post-avatar">
                        <img src="${escapeHTML(author?.avatar_url || DEFAULT_AVATAR)}" alt="${escapeHTML(author?.full_name || "")}" onerror="this.src='${DEFAULT_AVATAR}'">
                    </div>
                    <div class="post-author">
                        <button type="button" class="post-author-btn" data-open-profile="${escapeHTML(author?.id || "")}">
                            ${escapeHTML(author?.full_name || t("Sinif üzvü", "Class member"))}
                        </button>
                        <br>
                        <span>${escapeHTML(formatDateTime(post.created_at))}</span>
                    </div>
                </div>

                ${post.caption ? `<p style="margin-top:14px;font-size:13px;line-height:1.75;">${escapeHTML(post.caption)}</p>` : ""}

                <div style="display:flex;align-items:center;gap:12px;margin-top:14px;flex-wrap:wrap;">
                    <button type="button" class="post-action profile-like-btn ${liked ? "liked" : ""}" data-toggle-like="${escapeHTML(post.id)}">
                        ${liked ? "♥" : "♡"} <span>${likesCount}</span> ${t("bəyənmə", "likes")}
                    </button>
                    ${
                        canManage
                            ? `
                            <button type="button" class="post-owner-btn" data-edit-post="${escapeHTML(post.id)}">${t("Redaktə et", "Edit")}</button>
                            <button type="button" class="post-owner-btn delete" data-delete-post="${escapeHTML(post.id)}">${t("Sil", "Delete")}</button>
                            `
                            : ""
                    }
                </div>

                <div class="comments-list">${commentsHTML}</div>

                ${
                    state.isGuest
                        ? `<p class="form-hint">${t("Şərh yazmaq üçün sinif üzvü hesabınızla daxil olun.", "Sign in as a class member to comment.")}</p>`
                        : `
                        <form class="comment-form" id="modal-comment-form">
                            <input type="text" id="modal-comment-input" placeholder="${t("Şərh yaz...", "Write a comment...")}" maxlength="1000" required>
                            <button type="submit">${t("Göndər", "Send")}</button>
                        </form>
                        `
                }
            </div>
        </div>
    `;

    const prevBtn = getElement("lightbox-prev");
    const nextBtn = getElement("lightbox-next");
    if (prevBtn) prevBtn.addEventListener("click", () => navigateLightbox(-1));
    if (nextBtn) nextBtn.addEventListener("click", () => navigateLightbox(1));

    const commentForm = getElement("modal-comment-form");
    if (commentForm) {
        commentForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            const input = getElement("modal-comment-input");
            const content = input.value.trim();
            if (!content) return;
            await submitComment(post.id, content);
        });
    }
}

async function toggleLike(postId) {
    if (state.isGuest || !state.student) {
        showToast(t("Bəyənmək üçün daxil olun.", "Sign in to like posts."), "warning");
        return;
    }

    const existing = state.likes.find(
        (l) => l.post_id === postId && l.student_id === state.student.id
    );

    try {
        if (existing) {
            const { error } = await supabaseClient
                .from("likes")
                .delete()
                .eq("id", existing.id);
            if (error) throw error;
            state.likes = state.likes.filter((l) => l.id !== existing.id);
        } else {
            const { data, error } = await supabaseClient
                .from("likes")
                .insert({ post_id: postId, student_id: state.student.id })
                .select()
                .single();
            if (error) throw error;
            state.likes.push(data);
        }

        renderMemoriesPage();
        if (state.currentPostId === postId && getElement("post-modal")?.classList.contains("open")) {
            const post = getPostById(postId);
            if (post) renderPostDetailModal(post);
        }
        if (state.currentProfileId) {
            renderProfilePage(state.currentProfileId);
        }
    } catch (error) {
        console.error("Like toggle error:", error);
        showToast(
            t("Bəyənmə yenilənmədi. Supabase `likes` cədvəlini yoxlayın.", "Could not update like. Check the Supabase likes table."),
            "error"
        );
    }
}

async function submitComment(postId, content) {
    if (state.isGuest || !state.student) return;

    try {
        const { data, error } = await supabaseClient
            .from("comments")
            .insert({
                post_id: postId,
                author_id: state.student.id,
                content
            })
            .select()
            .single();

        if (error) throw error;

        state.comments.push(data);
        renderStatistics();
        renderMemoriesPage();

        const post = getPostById(postId);
        if (post) renderPostDetailModal(post);
        showToast(t("Şərh əlavə edildi.", "Comment added."));
    } catch (error) {
        console.error("Comment error:", error);
        showToast(t("Şərh göndərilərkən xəta baş verdi.", "Failed to post comment."), "error");
    }
}

async function deleteComment(commentId) {
    confirmAction(t("Bu şərhi silmək istəyirsiniz?", "Delete this comment?"), async () => {
        try {
            const { error } = await supabaseClient
                .from("comments")
                .delete()
                .eq("id", commentId);
            if (error) throw error;

            state.comments = state.comments.filter((c) => c.id !== commentId);
            renderStatistics();
            renderMemoriesPage();
            if (state.currentPostId) {
                const post = getPostById(state.currentPostId);
                if (post) renderPostDetailModal(post);
            }
            if (state.isAdmin) renderAdminComments();
            showToast(t("Şərh silindi.", "Comment deleted."));
        } catch (error) {
            console.error("Delete comment error:", error);
            showToast(t("Şərh silinə bilmədi.", "Failed to delete comment."), "error");
        }
    });
}

/* =========================================
   18. PROFILE PAGE & EDIT PROFILE
========================================= */

function openProfile(profileId) {
    if (!profileId) return;
    closeModal("post-modal");
    state.currentProfileId = profileId;
    renderProfilePage(profileId);
    showPage("profile");
}

function renderProfilePage(profileId) {
    const profile = getStudentById(profileId) || state.student;
    if (!profile) return;

    const isOwn = !state.isGuest && state.student && profile.id === state.student.id;
    const backBtn = getElement("profile-back-btn");
    if (backBtn) {
        backBtn.classList.toggle("hidden", isOwn);
    }

    const editBtn = getElement("edit-profile-btn");
    const uploadBtn = getElement("profile-upload-btn");
    if (isOwn) {
        showElement(editBtn);
        showElement(uploadBtn);
    } else {
        hideElement(editBtn);
        hideElement(uploadBtn);
    }

    setImage("profile-avatar", profile.avatar_url);
    setText("profile-name", profile.full_name || profile.username);
    setText("profile-nickname", profile.nickname ? `“${profile.nickname}”` : "");
    setText("profile-bio", profile.bio || profile.note || "");

    const bestFriend = getStudentById(profile.best_friend_id);
    const favTeacher = getTeacherById(profile.favourite_teacher_id);
    setText("profile-best-friend", bestFriend ? bestFriend.full_name : "—");
    setText("profile-favourite-teacher", favTeacher ? favTeacher.full_name : "—");

    const userPosts = getVisiblePosts().filter((p) => p.author_id === profile.id);
    const totalLikes = userPosts.reduce((sum, p) => sum + getPostLikes(p.id).length, 0);
    setText("profile-post-count", userPosts.length);
    setText("profile-like-count", totalLikes);

    const gallery = getElement("profile-posts");
    if (!gallery) return;

    if (!userPosts.length) {
        gallery.innerHTML = `
            <div class="empty-state">
                <span>✧</span>
                <p>${t("Hələ paylaşım yoxdur.", "No posts yet.")}</p>
            </div>
        `;
        return;
    }

    const idsList = userPosts.map((p) => p.id);
    gallery.innerHTML = userPosts
        .map((post) => {
            const mediaHTML =
                post.media_type === "video"
                    ? `<video src="${escapeHTML(post.media_url)}" muted playsinline preload="metadata"></video><span class="gallery-video-badge">▶</span>`
                    : `<img src="${escapeHTML(post.media_url)}" alt="${escapeHTML(post.caption || "Paylaşım")}" loading="lazy">`;
            return `
                <div class="profile-gallery-item" data-open-post="${escapeHTML(post.id)}" data-lightbox-scope="${escapeHTML(JSON.stringify(idsList))}">
                    ${mediaHTML}
                </div>
            `;
        })
        .join("");
}

function openEditProfileModal() {
    if (state.isGuest || !state.student) return;

    const s = state.student;
    getElement("edit-fullname").value = s.full_name || "";
    getElement("edit-nickname").value = s.nickname || "";
    getElement("edit-bio").value = s.bio || "";
    getElement("edit-avatar").value = "";

    const bfSelect = getElement("edit-best-friend");
    bfSelect.innerHTML =
        `<option value="">${t("Seçilməyib", "None")}</option>` +
        state.students
            .filter((st) => st.id !== s.id)
            .map(
                (st) =>
                    `<option value="${escapeHTML(st.id)}" ${st.id === s.best_friend_id ? "selected" : ""}>${escapeHTML(st.full_name)}</option>`
            )
            .join("");

    const ftSelect = getElement("edit-favourite-teacher");
    ftSelect.innerHTML =
        `<option value="">${t("Seçilməyib", "None")}</option>` +
        state.teachers
            .map(
                (tc) =>
                    `<option value="${escapeHTML(tc.id)}" ${tc.id === s.favourite_teacher_id ? "selected" : ""}>${escapeHTML(tc.full_name)}</option>`
            )
            .join("");

    openModal("profile-modal");
}

function setupProfileEvents() {
    const editBtn = getElement("edit-profile-btn");
    const uploadBtn = getElement("profile-upload-btn");
    const editForm = getElement("edit-profile-form");

    if (editBtn) editBtn.addEventListener("click", openEditProfileModal);
    if (uploadBtn) uploadBtn.addEventListener("click", () => openUploadModal(null));

    if (editForm) {
        editForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            if (state.isGuest || !state.student) return;

            const btn = editForm.querySelector('button[type="submit"]');
            if (btn) btn.disabled = true;

            try {
                let avatarUrl = state.student.avatar_url || "";
                const fileInput = getElement("edit-avatar");
                const selectedAvatar = state.croppedFiles["edit-avatar"] || fileInput.files?.[0];
                if (selectedAvatar) {
                    const uploaded = await uploadMediaFile(selectedAvatar, "avatars");
                    avatarUrl = uploaded.url;
                    delete state.croppedFiles["edit-avatar"];
                }

                const payload = {
                    full_name: getElement("edit-fullname").value.trim(),
                    nickname: getElement("edit-nickname").value.trim(),
                    bio: getElement("edit-bio").value.trim(),
                    best_friend_id: getElement("edit-best-friend").value || null,
                    favourite_teacher_id: getElement("edit-favourite-teacher").value || null,
                    avatar_url: avatarUrl
                };

                const { data, error } = await supabaseClient
                    .from("students")
                    .update(payload)
                    .eq("id", state.student.id)
                    .select()
                    .single();

                if (error) throw error;

                state.student = data;
                state.students = state.students.map((st) => (st.id === data.id ? data : st));

                updateHeader();
                renderAllPages();
                closeModal("profile-modal");
                showToast(t("Profil yeniləndi!", "Profile updated!"));
            } catch (error) {
                console.error("Edit profile error:", error);
                showToast(error.message || t("Profil yenilənə bilmədi.", "Failed to update profile."), "error");
            } finally {
                if (btn) btn.disabled = false;
            }
        });
    }
}

/* =========================================
   19. UPLOAD / EDIT / DELETE POST
========================================= */

function populatePostThemeSelect(selectedThemeId = "") {
    const select = getElement("post-theme");
    if (!select) return;
    select.innerHTML =
        `<option value="">${t("Temasız", "No theme")}</option>` +
        state.themes
            .map(
                (th) =>
                    `<option value="${escapeHTML(th.id)}" ${th.id === selectedThemeId ? "selected" : ""}>${escapeHTML(th.name)}</option>`
            )
            .join("");
}

function clearUploadPreview() {
    const preview = getElement("upload-preview");
    if (state.uploadPreviewUrl) {
        URL.revokeObjectURL(state.uploadPreviewUrl);
        state.uploadPreviewUrl = null;
    }
    if (preview) {
        preview.innerHTML = "";
        preview.classList.remove("visible");
    }
}

function openUploadModal(postId = null) {
    if (state.isGuest || !state.student) {
        showToast(t("Paylaşım etmək üçün daxil olun.", "Sign in to share posts."), "warning");
        return;
    }

    const form = getElement("upload-form");
    form.reset();
    clearUploadPreview();

    const editIdInput = getElement("post-edit-id");
    const mediaGroup = getElement("post-media-group");
    const mediaInput = getElement("post-media");
    const title = getElement("upload-modal-title");
    const submitBtn = getElement("upload-submit-btn");

    if (postId) {
        const post = getPostById(postId);
        if (!post) return;
        closeModal("post-modal");
        editIdInput.value = post.id;
        getElement("post-caption").value = post.caption || "";
        getElement("post-visibility").value = post.visibility || "public";
        populatePostThemeSelect(getPostThemeId(post.id));
        hideElement(mediaGroup);
        mediaInput.required = false;
        title.textContent = t("Paylaşımı redaktə et", "Edit post");
        submitBtn.textContent = t("Yadda saxla", "Save changes");
    } else {
        editIdInput.value = "";
        populatePostThemeSelect("");
        showElement(mediaGroup);
        mediaInput.required = true;
        title.textContent = t("Yeni paylaşım", "New post");
        submitBtn.textContent = t("Paylaş", "Share");
    }

    openModal("upload-modal");
}

function setupUploadEvents() {
    const mediaInput = getElement("post-media");
    const preview = getElement("upload-preview");
    const form = getElement("upload-form");

    if (mediaInput && preview) {
        mediaInput.addEventListener("change", () => {
            clearUploadPreview();
            const files = Array.from(mediaInput.files || []);
            if (!files.length) return;

            preview.innerHTML = files
                .map((file) => {
                    const url = URL.createObjectURL(file);
                    return file.type.startsWith("video/")
                        ? `<video src="${url}" controls playsinline></video>`
                        : `<img src="${url}" alt="Önizləmə">`;
                })
                .join("");
            preview.classList.add("visible");
        });
    }

    if (form) {
        form.addEventListener("submit", async (event) => {
            event.preventDefault();
            if (state.isGuest || !state.student) return;

            const submitBtn = getElement("upload-submit-btn");
            if (submitBtn) submitBtn.disabled = true;

            try {
                const editId = getElement("post-edit-id").value;
                const caption = getElement("post-caption").value.trim();
                const visibility = getElement("post-visibility").value;
                const themeId = getElement("post-theme").value;

                if (editId) {
                    const { data, error } = await supabaseClient
                        .from("posts")
                        .update({ caption, visibility })
                        .eq("id", editId)
                        .select()
                        .single();
                    if (error) throw error;

                    state.posts = state.posts.map((p) => (p.id === editId ? data : p));

                    // Update theme link
                    await supabaseClient.from("theme_items").delete().eq("post_id", editId);
                    state.themeItems = state.themeItems.filter((ti) => ti.post_id !== editId);

                    if (themeId) {
                        const { data: rel, error: relErr } = await supabaseClient
                            .from("theme_items")
                            .insert({ theme_id: themeId, post_id: editId })
                            .select()
                            .single();
                        if (!relErr && rel) state.themeItems.push(rel);
                    }

                    showToast(t("Paylaşım yeniləndi!", "Post updated!"));
                } else {
                    const files = Array.from(mediaInput.files || []);
                    if (!files.length) {
                        showToast(t("Şəkil və ya video seçin.", "Select an image or video."), "error");
                        return;
                    }

                    const createdPosts = [];
                    for (const file of files) {
                        const uploaded = await uploadMediaFile(file, "posts");
                        const { data, error } = await supabaseClient
                            .from("posts")
                            .insert({
                                author_id: state.student.id,
                                media_url: uploaded.url,
                                media_type: uploaded.type,
                                caption,
                                visibility
                            })
                            .select()
                            .single();

                        if (error) throw error;
                        createdPosts.push(data);

                        if (themeId) {
                            const { data: rel, error: relErr } = await supabaseClient
                                .from("theme_items")
                                .insert({ theme_id: themeId, post_id: data.id })
                                .select()
                                .single();
                            if (!relErr && rel) state.themeItems.push(rel);
                        }
                    }

                    state.posts.unshift(...createdPosts.reverse());
                    showToast(
                        createdPosts.length === 1
                            ? t("Paylaşım əlavə edildi!", "Post shared!")
                            : t(`${createdPosts.length} paylaşım əlavə edildi!`, `${createdPosts.length} posts shared!`)
                    );
                }

                clearUploadPreview();
                renderAllPages();
                closeModal("upload-modal");
            } catch (error) {
                console.error("Upload error:", error);
                showToast(error.message || t("Paylaşım zamanı xəta baş verdi.", "Upload failed."), "error");
            } finally {
                if (submitBtn) submitBtn.disabled = false;
            }
        });
    }
}

function deletePost(postId) {
    confirmAction(t("Bu paylaşımı silmək istəyirsiniz?", "Delete this post?"), async () => {
        try {
            const { error } = await supabaseClient.from("posts").delete().eq("id", postId);
            if (error) throw error;

            state.posts = state.posts.filter((p) => p.id !== postId);
            state.comments = state.comments.filter((c) => c.post_id !== postId);
            state.likes = state.likes.filter((l) => l.post_id !== postId);
            state.themeItems = state.themeItems.filter((ti) => ti.post_id !== postId);
            if (state.randomMemoryId === postId) state.randomMemoryId = null;

            closeModal("post-modal");
            renderAllPages();
            showToast(t("Paylaşım silindi.", "Post deleted."));
        } catch (error) {
            console.error("Delete post error:", error);
            showToast(t("Paylaşım silinə bilmədi.", "Failed to delete post."), "error");
        }
    });
}

/* =========================================
   20. LETTERS (TIME CAPSULE)
========================================= */

function renderLettersPage() {
    const select = getElement("letter-recipient");
    if (select) {
        const currentVal = select.value;
        const classmates = state.students.filter(
            (s) => !state.student || s.id !== state.student.id
        );
        select.innerHTML = `
            <option value="self">${t("Gələcəkdəki özümə", "To my future self")}</option>
            <option value="class">${t("Bütün sinfə", "To the whole class")}</option>
            ${
                classmates.length
                    ? `<optgroup label="${t("Sinif yoldaşlarım", "Classmates")}">
                        ${classmates.map((s) => `<option value="student:${escapeHTML(s.id)}">${escapeHTML(s.full_name)}</option>`).join("")}
                       </optgroup>`
                    : ""
            }
        `;
        if (currentVal) select.value = currentVal;
    }

    const list = getElement("letters-list");
    if (!list) return;

    if (state.isGuest) {
        list.innerHTML = `
            <div class="empty-state">
                <span>✉</span>
                <p>${t("Məktubları görmək və yazmaq üçün sinif üzvü kimi daxil olun.", "Sign in as a class member to view and write letters.")}</p>
            </div>
        `;
        return;
    }

    if (!state.letters.length) {
        list.innerHTML = `
            <div class="empty-state">
                <span>✉</span>
                <p>${t("Qutuda hələ məktub yoxdur.", "No letters in the capsule yet.")}</p>
            </div>
        `;
        return;
    }

    const now = Date.now();
    list.innerHTML = state.letters
        .map((letter) => {
            const openTime = new Date(letter.open_at).getTime();
            const isUnlocked = openTime <= now || state.isAdmin;
            const author = getStudentById(letter.author_id);
            let recipientLabel = t("Gələcəkdəki özünə", "To future self");
            if (letter.recipient_type === "class") {
                recipientLabel = t("Bütün sinfə", "To whole class");
            } else if (letter.recipient_type === "student") {
                const rec = getStudentById(letter.recipient_student_id);
                recipientLabel = rec ? rec.full_name : t("Sinif yoldaşı", "Classmate");
            }

            return `
                <div class="letter-card ${isUnlocked ? "" : "locked"}">
                    <div class="letter-card-header">
                        <h3>${isUnlocked ? "✉" : "🔒"} ${escapeHTML(letter.title)}</h3>
                    </div>
                    <div class="letter-meta">
                        <span>${t("Kimdən:", "From:")} <strong>${escapeHTML(author?.full_name || "—")}</strong></span>
                        <span>${t("Kimə:", "To:")} <strong>${escapeHTML(recipientLabel)}</strong></span>
                    </div>
                    ${
                        isUnlocked && letter.content
                            ? `<div class="letter-body">${escapeHTML(letter.content)}</div>`
                            : `<p>${t("Açılış vaxtı:", "Opens on:")} ${escapeHTML(formatDateTime(letter.open_at))}</p>`
                    }
                    <span class="letter-status ${isUnlocked ? "unlocked" : ""}">
                        ${isUnlocked ? t("● AÇILDI", "● UNLOCKED") : t("● KİLİDLİDİR", "● LOCKED")}
                    </span>
                </div>
            `;
        })
        .join("");
}

function setupLetterEvents() {
    const form = getElement("letter-form");
    if (!form) return;

    const dateInput = getElement("letter-open-date");
    if (dateInput) {
        const minDate = new Date(Date.now() + 60 * 60 * 1000);
        dateInput.min = toDatetimeLocalValue(minDate.toISOString());
    }

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (state.isGuest || !state.student) {
            showToast(t("Məktub yazmaq üçün daxil olun.", "Sign in to write letters."), "warning");
            return;
        }

        const recipientRaw = getElement("letter-recipient").value;
        const title = getElement("letter-title").value.trim();
        const content = getElement("letter-content").value.trim();
        const openDateRaw = getElement("letter-open-date").value;

        const openDate = new Date(openDateRaw);
        if (Number.isNaN(openDate.getTime()) || openDate.getTime() <= Date.now()) {
            showToast(t("Açılış tarixi gələcəkdə olmalıdır.", "Opening date must be in the future."), "error");
            return;
        }

        let recipientType = "self";
        let recipientStudentId = null;
        if (recipientRaw === "class") {
            recipientType = "class";
        } else if (recipientRaw.startsWith("student:")) {
            recipientType = "student";
            recipientStudentId = recipientRaw.replace("student:", "");
        }

        const btn = form.querySelector('button[type="submit"]');
        if (btn) btn.disabled = true;

        try {
            const { error } = await supabaseClient.from("letters").insert({
                author_id: state.student.id,
                recipient_type: recipientType,
                recipient_student_id: recipientStudentId,
                title,
                content,
                open_at: openDate.toISOString()
            });

            if (error) throw error;

            form.reset();
            await loadLetters();
            renderLettersPage();
            renderStatistics();
            showToast(t("Məktubunuz qutuya atıldı! ✉", "Your letter has been sealed! ✉"));
        } catch (error) {
            console.error("Letter insert error:", error);
            showToast(t("Məktub göndərilərkən xəta baş verdi.", "Failed to save letter."), "error");
        } finally {
            if (btn) btn.disabled = false;
        }
    });
}

/* =========================================
   21. THEMES
========================================= */

function renderThemesDropdown() {
    const dropdown = getElement("theme-dropdown");
    if (!dropdown) return;

    const themes = getVisibleThemes();
    const linksHTML = themes
        .map(
            (th) => `
                <a href="#" class="theme-orb-link" data-open-theme="${escapeHTML(th.id)}">
                    <span class="theme-orb">
                        <img src="${escapeHTML(th.cover_url || "assets/images/class-background.jpg")}" alt="${escapeHTML(th.name)}">
                    </span>
                    <span class="theme-orb-name">${escapeHTML(th.name)}</span>
                </a>
            `
        )
        .join("");

    dropdown.innerHTML = `
        <a href="#" class="dropdown-all-link" data-page-link="themes">${t("Bütün temalar →", "All themes →")}</a>
        ${themes.length ? `<div class="dropdown-divider"></div>${linksHTML}` : `<div class="dropdown-loading">${t("Hələ tema yoxdur.", "No themes yet.")}</div>`}
    `;
}

function renderThemesPage() {
    const grid = getElement("themes-grid");
    if (!grid) return;

    const themes = getVisibleThemes();
    if (!themes.length) {
        grid.innerHTML = `
            <div class="empty-state">
                <span>★</span>
                <p>${t("Hələ tema yaradılmayıb.", "No themes created yet.")}</p>
            </div>
        `;
        return;
    }

    grid.innerHTML = themes
        .map((th) => {
            const count = state.themeItems.filter((ti) => ti.theme_id === th.id).length;
            return `
                <div class="theme-card" data-open-theme="${escapeHTML(th.id)}">
                    <div class="theme-card-orb">
                        <img src="${escapeHTML(th.cover_url || "assets/images/class-background.jpg")}" alt="${escapeHTML(th.name)}" loading="lazy" onerror="this.src='assets/images/class-background.jpg'">
                    </div>
                    <span class="theme-visibility">${th.visibility === "private" ? "PRIVATE" : "PUBLIC"}</span>
                    <div class="theme-card-overlay">
                        <h3>${escapeHTML(th.name)}</h3>
                        <p>${escapeHTML(th.description || `${count} ${t("paylaşım", "posts")}`)}</p>
                    </div>
                </div>
            `;
        })
        .join("");
}

function renderThemeDetailPage(themeId) {
    const container = getElement("theme-detail-container");
    if (!container) return;

    const theme = getThemeById(themeId);
    if (!theme) {
        container.innerHTML = `<div class="empty-state"><p>${t("Tema tapılmadı.", "Theme not found.")}</p></div>`;
        return;
    }

    if (theme.visibility === "private" && state.isGuest) {
        showToast(t("Bu temaya baxmaq üçün daxil olun.", "Sign in to view this theme."), "warning");
        return;
    }

    state.currentThemeId = themeId;

    const linkedIds = state.themeItems
        .filter((ti) => ti.theme_id === themeId)
        .map((ti) => ti.post_id);
    const posts = getVisiblePosts().filter((p) => linkedIds.includes(p.id));
    const postIds = posts.map((p) => p.id);

    const postsHTML = posts.length
        ? `<div class="theme-post-grid">
            ${posts
                .map((post) => {
                    const author = getStudentById(post.author_id);
                    const media =
                        post.media_type === "video"
                            ? `<video src="${escapeHTML(post.media_url)}" controls playsinline preload="metadata"></video>`
                            : `<img src="${escapeHTML(post.media_url)}" alt="${escapeHTML(post.caption || "")}" loading="lazy">`;
                    return `
                        <div class="theme-post-item" data-open-post="${escapeHTML(post.id)}" data-lightbox-scope="${escapeHTML(JSON.stringify(postIds))}">
                            ${media}
                            <div class="theme-post-caption">
                                ${escapeHTML(post.caption || "")}
                                <small>${escapeHTML(author?.full_name || "")} · ${escapeHTML(formatDate(post.created_at))}</small>
                            </div>
                        </div>
                    `;
                })
                .join("")}
           </div>`
        : `<div class="empty-state"><span>✧</span><p>${t("Bu temada hələ paylaşım yoxdur.", "No posts in this theme yet.")}</p></div>`;

    container.innerHTML = `
        <div class="theme-detail-header">
            <span class="section-eyebrow">${t("XÜSUSİ KOLLEKSİYA", "SPECIAL COLLECTION")}</span>
            <h1>${escapeHTML(theme.name)}</h1>
            <p>${escapeHTML(theme.description || "")}</p>
            <div class="theme-detail-meta">
                <span class="theme-badge ${theme.visibility === "private" ? "private" : ""}">${theme.visibility === "private" ? "PRIVATE" : "PUBLIC"}</span>
                <span class="count-label">${posts.length} ${t("paylaşım", "posts")}</span>
            </div>
            ${theme.cover_url ? `<img src="${escapeHTML(theme.cover_url)}" alt="${escapeHTML(theme.name)}" class="theme-detail-cover">` : ""}
        </div>
        ${postsHTML}
    `;
}

/* =========================================
   22. COUNTDOWNS & SNOW EFFECT
========================================= */

function getNewYearTarget() {
    if (state.settings.new_year_date) {
        const custom = new Date(state.settings.new_year_date);
        if (!Number.isNaN(custom.getTime())) {
            return { date: custom, year: custom.getFullYear() };
        }
    }
    const now = new Date();
    const targetYear = now.getFullYear() + 1;
    // Bakı vaxtı (UTC+4)
    return {
        date: new Date(`${targetYear}-01-01T00:00:00+04:00`),
        year: targetYear
    };
}

function updateSingleCountdown(targetDate, prefix, celebrationId, gridId) {
    const grid = getElement(gridId);
    const celebration = getElement(celebrationId);
    const diff = targetDate.getTime() - Date.now();

    if (diff <= 0) {
        setText(`${prefix}-days`, "00");
        setText(`${prefix}-hours`, "00");
        setText(`${prefix}-minutes`, "00");
        setText(`${prefix}-seconds`, "00");
        if (grid) hideElement(grid);
        if (celebration) showElement(celebration);
        return;
    }

    if (grid) showElement(grid);
    if (celebration) hideElement(celebration);

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const minutes = Math.floor((diff / (1000 * 60)) % 60);
    const seconds = Math.floor((diff / 1000) % 60);

    setText(`${prefix}-days`, padTwo(days));
    setText(`${prefix}-hours`, padTwo(hours));
    setText(`${prefix}-minutes`, padTwo(minutes));
    setText(`${prefix}-seconds`, padTwo(seconds));
}

function updateCountdowns() {
    const ny = getNewYearTarget();
    setText("ny-hero-year", ny.year);
    setText("new-year-title", t(`${ny.year}-ci ilə qalan vaxt`, `Time left until ${ny.year}`));
    setText(
        "new-year-date-display",
        t(`1 yanvar ${ny.year} · 00:00 · Bakı vaxtı`, `January 1, ${ny.year} · 00:00 · Baku time`)
    );
    updateSingleCountdown(ny.date, "ny", "new-year-celebration", "new-year-countdown");

    const gradRaw = state.settings.graduation_date;
    if (gradRaw) {
        const gradDate = new Date(gradRaw);
        if (!Number.isNaN(gradDate.getTime())) {
            setText("graduation-date-display", formatDateTime(gradDate));
            updateSingleCountdown(gradDate, "grad", "graduation-celebration", "graduation-countdown");
            return;
        }
    }
    setText(
        "graduation-date-display",
        t("Tarix admin tərəfindən təyin ediləcək.", "Date will be set by the admin.")
    );
    showElement(getElement("graduation-countdown"));
    hideElement(getElement("graduation-celebration"));
}

function startCountdowns() {
    if (state.countdownTimer) clearInterval(state.countdownTimer);
    updateCountdowns();
    state.countdownTimer = setInterval(updateCountdowns, 1000);
}

function initSnowEffect() {
    if (state.snowInitialized) return;
    const container = getElement("snow-container");
    if (!container) return;

    state.snowInitialized = true;
    const fragment = document.createDocumentFragment();
    for (let i = 0; i < 32; i++) {
        const flake = document.createElement("span");
        flake.className = "snowflake";
        flake.textContent = i % 3 === 0 ? "✦" : "❄";
        flake.style.left = `${Math.random() * 100}%`;
        flake.style.fontSize = `${8 + Math.random() * 14}px`;
        flake.style.opacity = `${0.3 + Math.random() * 0.55}`;
        flake.style.animationDuration = `${6 + Math.random() * 10}s`;
        flake.style.animationDelay = `${-Math.random() * 12}s`;
        fragment.appendChild(flake);
    }
    container.appendChild(fragment);
}

/* =========================================
   23. ADMIN PANEL
========================================= */

function renderAdminPage() {
    if (!state.isAdmin) return;
    renderAdminStats();
    renderAdminStudents();
    renderAdminTeachers();
    renderAdminThemes();
    renderAdminMemories();
    renderAdminAwards();
    renderAdminPosts();
    renderAdminComments();
    renderAdminLetters();
    populateAdminSettingsForm();
}

function renderAdminStats() {
    const container = getElement("admin-statistics");
    if (!container) return;
    const cards = [
        [state.students.length, t("Şagird", "Students")],
        [state.teachers.length, t("Müəllim", "Teachers")],
        [state.posts.length, t("Paylaşım", "Posts")],
        [state.comments.length, t("Şərh", "Comments")],
        [state.themes.length, t("Tema", "Themes")],
        [state.memories.length, t("Tarixçə", "Timeline")],
        [state.awards.length, t("Mükafat", "Awards")],
        [state.letters.length, t("Məktub", "Letters")]
    ];
    container.innerHTML = cards
        .map(
            ([val, label]) => `
            <div class="admin-stat-card">
                <strong>${val}</strong>
                <span>${escapeHTML(label)}</span>
            </div>
        `
        )
        .join("");
}

function renderAdminStudents() {
    const el = getElement("admin-students-list");
    if (!el) return;
    if (!state.students.length) {
        el.innerHTML = `<div class="empty-state"><p>${t("Şagird yoxdur.", "No students.")}</p></div>`;
        return;
    }
    el.innerHTML = `
        <table class="admin-table">
            <thead>
                <tr>
                    <th>Şəkil</th>
                    <th>Ad Soyad</th>
                    <th>İstifadəçi</th>
                    <th>Rol</th>
                    <th>Əməliyyat</th>
                </tr>
            </thead>
            <tbody>
                ${state.students
                    .map(
                        (s) => `
                        <tr>
                            <td><img src="${escapeHTML(s.avatar_url || DEFAULT_AVATAR)}" class="admin-avatar-thumb" onerror="this.src='${DEFAULT_AVATAR}'"></td>
                            <td>${escapeHTML(s.full_name)}</td>
                            <td>${escapeHTML(s.username)}</td>
                            <td>${escapeHTML(({
                                member: "Member",
                                teacher: "Teacher",
                                representative: "Class representative",
                                admin: "Administrator"
                            })[s.role || "member"] || "Member")}</td>
                            <td class="admin-actions">
                                <button type="button" class="admin-action-btn" data-admin-edit-student="${escapeHTML(s.id)}">${t("Düzəlt", "Edit")}</button>
                                <button type="button" class="admin-action-btn delete" data-admin-delete-student="${escapeHTML(s.id)}">${t("Sil", "Delete")}</button>
                            </td>
                        </tr>`
                    )
                    .join("")}
            </tbody>
        </table>
    `;
}

function renderAdminTeachers() {
    const el = getElement("admin-teachers-list");
    if (!el) return;
    if (!state.teachers.length) {
        el.innerHTML = `<div class="empty-state"><p>${t("Müəllim yoxdur.", "No teachers.")}</p></div>`;
        return;
    }
    el.innerHTML = `
        <table class="admin-table">
            <thead>
                <tr><th>Şəkil</th><th>Ad Soyad</th><th>Fənn</th><th>Əməliyyat</th></tr>
            </thead>
            <tbody>
                ${state.teachers
                    .map(
                        (tc) => `
                        <tr>
                            <td><img src="${escapeHTML(tc.photo_url || DEFAULT_AVATAR)}" class="admin-avatar-thumb" onerror="this.src='${DEFAULT_AVATAR}'"></td>
                            <td>${escapeHTML(tc.full_name)}</td>
                            <td>${escapeHTML(tc.subject || "")}</td>
                            <td class="admin-actions">
                                <button type="button" class="admin-action-btn" data-admin-edit-teacher="${escapeHTML(tc.id)}">${t("Düzəlt", "Edit")}</button>
                                <button type="button" class="admin-action-btn delete" data-admin-delete-teacher="${escapeHTML(tc.id)}">${t("Sil", "Delete")}</button>
                            </td>
                        </tr>`
                    )
                    .join("")}
            </tbody>
        </table>
    `;
}

function renderAdminThemes() {
    const el = getElement("admin-themes-list");
    if (!el) return;
    if (!state.themes.length) {
        el.innerHTML = `<div class="empty-state"><p>${t("Tema yoxdur.", "No themes.")}</p></div>`;
        return;
    }
    el.innerHTML = `
        <table class="admin-table">
            <thead>
                <tr><th>Ad</th><th>Görünürlük</th><th>Paylaşım sayı</th><th>Əməliyyat</th></tr>
            </thead>
            <tbody>
                ${state.themes
                    .map((th) => {
                        const count = state.themeItems.filter((ti) => ti.theme_id === th.id).length;
                        return `
                        <tr>
                            <td>${escapeHTML(th.name)}</td>
                            <td>${escapeHTML(th.visibility)}</td>
                            <td>${count}</td>
                            <td class="admin-actions">
                                <button type="button" class="admin-action-btn" data-admin-edit-theme="${escapeHTML(th.id)}">${t("Düzəlt", "Edit")}</button>
                                <button type="button" class="admin-action-btn delete" data-admin-delete-theme="${escapeHTML(th.id)}">${t("Sil", "Delete")}</button>
                            </td>
                        </tr>`;
                    })
                    .join("")}
            </tbody>
        </table>
    `;
}

function renderAdminMemories() {
    const el = getElement("admin-memories-list");
    if (!el) return;
    if (!state.memories.length) {
        el.innerHTML = `<div class="empty-state"><p>${t("Tarixçə hadisəsi yoxdur.", "No timeline events.")}</p></div>`;
        return;
    }
    const sorted = [...state.memories].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
    el.innerHTML = `
        <table class="admin-table">
            <thead>
                <tr><th>Sıra</th><th>İl / Etiket</th><th>Başlıq</th><th>Əməliyyat</th></tr>
            </thead>
            <tbody>
                ${sorted
                    .map(
                        (m) => `
                        <tr>
                            <td>${m.sort_order ?? 0}</td>
                            <td>${escapeHTML(m.year_label)}</td>
                            <td>${escapeHTML(m.title)}</td>
                            <td class="admin-actions">
                                <button type="button" class="admin-action-btn" data-admin-edit-memory="${escapeHTML(m.id)}">${t("Düzəlt", "Edit")}</button>
                                <button type="button" class="admin-action-btn delete" data-admin-delete-memory="${escapeHTML(m.id)}">${t("Sil", "Delete")}</button>
                            </td>
                        </tr>`
                    )
                    .join("")}
            </tbody>
        </table>
    `;
}

function renderAdminAwards() {
    const el = getElement("admin-awards-list");
    if (!el) return;
    if (!state.awards.length) {
        el.innerHTML = `<div class="empty-state"><p>${t("Mükafat yoxdur.", "No awards.")}</p></div>`;
        return;
    }
    el.innerHTML = `
        <table class="admin-table">
            <thead>
                <tr><th>İkon</th><th>Başlıq</th><th>Açıqlama</th><th>Əməliyyat</th></tr>
            </thead>
            <tbody>
                ${state.awards
                    .map(
                        (a) => `
                        <tr>
                            <td>${escapeHTML(a.icon || "🏆")}</td>
                            <td>${escapeHTML(a.title)}</td>
                            <td>${escapeHTML(a.description || "")}</td>
                            <td class="admin-actions">
                                <button type="button" class="admin-action-btn" data-admin-edit-award="${escapeHTML(a.id)}">${t("Düzəlt", "Edit")}</button>
                                <button type="button" class="admin-action-btn delete" data-admin-delete-award="${escapeHTML(a.id)}">${t("Sil", "Delete")}</button>
                            </td>
                        </tr>`
                    )
                    .join("")}
            </tbody>
        </table>
    `;
}

function renderAdminPosts() {
    const el = getElement("admin-posts-list");
    if (!el) return;
    if (!state.posts.length) {
        el.innerHTML = `<div class="empty-state"><p>${t("Paylaşım yoxdur.", "No posts.")}</p></div>`;
        return;
    }
    el.innerHTML = `
        <table class="admin-table">
            <thead>
                <tr><th>Media</th><th>Müəllif</th><th>Tip</th><th>Görünürlük</th><th>Tarix</th><th>Əməliyyat</th></tr>
            </thead>
            <tbody>
                ${state.posts
                    .map((p) => {
                        const author = getStudentById(p.author_id);
                        const thumb =
                            p.media_type === "video"
                                ? "<span>▷ Video</span>"
                                : `<img src="${escapeHTML(p.media_url)}" class="admin-media-thumb">`;
                        return `
                        <tr>
                            <td>${thumb}</td>
                            <td>${escapeHTML(author?.full_name || "—")}</td>
                            <td>${escapeHTML(p.media_type)}</td>
                            <td>${escapeHTML(p.visibility)}</td>
                            <td>${escapeHTML(formatDate(p.created_at))}</td>
                            <td class="admin-actions">
                                <button type="button" class="admin-action-btn" data-open-post="${escapeHTML(p.id)}">${t("Bax", "View")}</button>
                                <button type="button" class="admin-action-btn delete" data-delete-post="${escapeHTML(p.id)}">${t("Sil", "Delete")}</button>
                            </td>
                        </tr>`;
                    })
                    .join("")}
            </tbody>
        </table>
    `;
}

function renderAdminComments() {
    const el = getElement("admin-comments-list");
    if (!el) return;
    if (!state.comments.length) {
        el.innerHTML = `<div class="empty-state"><p>${t("Şərh yoxdur.", "No comments.")}</p></div>`;
        return;
    }
    el.innerHTML = `
        <table class="admin-table">
            <thead>
                <tr><th>Müəllif</th><th>Şərh</th><th>Tarix</th><th>Əməliyyat</th></tr>
            </thead>
            <tbody>
                ${state.comments
                    .map((c) => {
                        const author = getStudentById(c.author_id);
                        return `
                        <tr>
                            <td>${escapeHTML(author?.full_name || "—")}</td>
                            <td>${escapeHTML(c.content)}</td>
                            <td>${escapeHTML(formatDateTime(c.created_at))}</td>
                            <td class="admin-actions">
                                <button type="button" class="admin-action-btn delete" data-delete-comment="${escapeHTML(c.id)}">${t("Sil", "Delete")}</button>
                            </td>
                        </tr>`;
                    })
                    .join("")}
            </tbody>
        </table>
    `;
}

function renderAdminLetters() {
    const el = getElement("admin-letters-list");
    if (!el) return;
    if (!state.letters.length) {
        el.innerHTML = `<div class="empty-state"><p>${t("Məktub yoxdur.", "No letters.")}</p></div>`;
        return;
    }
    el.innerHTML = `
        <table class="admin-table">
            <thead>
                <tr><th>Başlıq</th><th>Müəllif</th><th>Açılış</th><th>Əməliyyat</th></tr>
            </thead>
            <tbody>
                ${state.letters
                    .map((l) => {
                        const author = getStudentById(l.author_id);
                        return `
                        <tr>
                            <td>${escapeHTML(l.title)}</td>
                            <td>${escapeHTML(author?.full_name || "—")}</td>
                            <td>${escapeHTML(formatDateTime(l.open_at))}</td>
                            <td class="admin-actions">
                                <button type="button" class="admin-action-btn delete" data-admin-delete-letter="${escapeHTML(l.id)}">${t("Sil", "Delete")}</button>
                            </td>
                        </tr>`;
                    })
                    .join("")}
            </tbody>
        </table>
    `;
}

function populateAdminSettingsForm() {
    const cls = getElement("setting-class-name");
    const est = getElement("setting-est-year");
    const grad = getElement("setting-graduation-date");
    const ny = getElement("setting-new-year-date");
    const teacherSel = getElement("setting-teacher-id");
    const repSel = getElement("setting-representative-id");

    if (cls) cls.value = state.settings.class_name || "11Z";
    if (est) est.value = state.settings.est_year || "2024";
    if (grad) grad.value = toDatetimeLocalValue(state.settings.graduation_date);
    if (ny) ny.value = toDatetimeLocalValue(state.settings.new_year_date);

    if (teacherSel) {
        teacherSel.innerHTML =
            `<option value="">${t("Seçilməyib", "None")}</option>` +
            state.teachers
                .map(
                    (tc) =>
                        `<option value="${escapeHTML(tc.id)}" ${tc.id === state.settings.class_teacher_id ? "selected" : ""}>${escapeHTML(tc.full_name)}</option>`
                )
                .join("");
    }
    if (repSel) {
        repSel.innerHTML =
            `<option value="">${t("Seçilməyib", "None")}</option>` +
            state.students
                .map(
                    (s) =>
                        `<option value="${escapeHTML(s.id)}" ${s.id === state.settings.representative_id ? "selected" : ""}>${escapeHTML(s.full_name)}</option>`
                )
                .join("");
    }
}

async function saveSettingPair(key, value) {
    const { error } = await supabaseClient
        .from("settings")
        .upsert({ key, value: value ?? "" }, { onConflict: "key" });
    if (error) throw error;
    state.settings[key] = value ?? "";
}

function openAdminStudentModal(studentId = null) {
    const form = getElement("student-form");
    form.reset();
    getElement("student-id").value = "";
    getElement("student-modal-title").textContent = t("Şagird əlavə et", "Add student");

    if (studentId) {
        const s = getStudentById(studentId);
        if (!s) return;
        getElement("student-modal-title").textContent = t("Şagirdi redaktə et", "Edit student");
        getElement("student-id").value = s.id;
        getElement("student-fullname").value = s.full_name || "";
        getElement("student-username").value = s.username || "";
        getElement("student-email").value = s.email || "";
        getElement("student-role").value = s.role || "member";
        getElement("student-nickname").value = s.nickname || "";
        getElement("student-note").value = s.note || "";
    }
    openModal("student-modal");
}

function openAdminTeacherModal(teacherId = null) {
    const form = getElement("teacher-form");
    form.reset();
    getElement("teacher-id").value = "";
    getElement("teacher-modal-title").textContent = t("Müəllim əlavə et", "Add teacher");

    if (teacherId) {
        const tc = getTeacherById(teacherId);
        if (!tc) return;
        getElement("teacher-modal-title").textContent = t("Müəllimi redaktə et", "Edit teacher");
        getElement("teacher-id").value = tc.id;
        getElement("teacher-fullname").value = tc.full_name || "";
        getElement("teacher-subject-input").value = tc.subject || "";
        getElement("teacher-note-input").value = tc.description || "";
    }
    openModal("teacher-modal");
}

function openAdminThemeModal(themeId = null) {
    const form = getElement("theme-form");
    form.reset();
    getElement("theme-id").value = "";
    getElement("theme-modal-title").textContent = t("Yeni tema yarat", "Create theme");

    if (themeId) {
        const th = getThemeById(themeId);
        if (!th) return;
        getElement("theme-modal-title").textContent = t("Temanı redaktə et", "Edit theme");
        getElement("theme-id").value = th.id;
        getElement("theme-name").value = th.name || "";
        getElement("theme-description").value = th.description || "";
        getElement("theme-visibility").value = th.visibility || "public";
    }
    openModal("theme-modal");
}

function openAdminMemoryModal(memoryId = null) {
    const form = getElement("memory-form");
    form.reset();
    getElement("memory-id").value = "";
    getElement("memory-modal-title").textContent = t("Tarixçə hadisəsi əlavə et", "Add timeline event");

    if (memoryId) {
        const m = state.memories.find((item) => item.id === memoryId);
        if (!m) return;
        getElement("memory-modal-title").textContent = t("Hadisəni redaktə et", "Edit timeline event");
        getElement("memory-id").value = m.id;
        getElement("memory-year").value = m.year_label || "";
        getElement("memory-title").value = m.title || "";
        getElement("memory-description").value = m.description || "";
        getElement("memory-order").value = m.sort_order ?? 0;
    }
    openModal("memory-modal");
}

function openAdminAwardModal(awardId = null) {
    const form = getElement("award-form");
    form.reset();
    getElement("award-id").value = "";
    getElement("award-modal-title").textContent = t("Mükafat əlavə et", "Add award");

    if (awardId) {
        const a = state.awards.find((item) => item.id === awardId);
        if (!a) return;
        getElement("award-modal-title").textContent = t("Mükafatı redaktə et", "Edit award");
        getElement("award-id").value = a.id;
        getElement("award-icon").value = a.icon || "🏆";
        getElement("award-title").value = a.title || "";
        getElement("award-description").value = a.description || "";
    }
    openModal("award-modal");
}

function setupAdminEvents() {
    // Admin tabs
    $$(".admin-tab").forEach((tab) => {
        tab.addEventListener("click", () => {
            const target = tab.dataset.adminTab;
            state.activeAdminTab = target;
            $$(".admin-tab").forEach((el) => el.classList.toggle("active", el === tab));
            $$(".admin-panel").forEach((panel) => {
                panel.classList.toggle("active", panel.id === `admin-panel-${target}`);
            });
        });
    });

    const addStudentBtn = getElement("add-student-btn");
    const addTeacherBtn = getElement("add-teacher-btn");
    const addThemeBtn = getElement("add-theme-btn");
    const addMemoryBtn = getElement("add-memory-btn");
    const addAwardBtn = getElement("add-award-btn");

    if (addStudentBtn) addStudentBtn.addEventListener("click", () => openAdminStudentModal(null));
    if (addTeacherBtn) addTeacherBtn.addEventListener("click", () => openAdminTeacherModal(null));
    if (addThemeBtn) addThemeBtn.addEventListener("click", () => openAdminThemeModal(null));
    if (addMemoryBtn) addMemoryBtn.addEventListener("click", () => openAdminMemoryModal(null));
    if (addAwardBtn) addAwardBtn.addEventListener("click", () => openAdminAwardModal(null));

    // Student form
    const studentForm = getElement("student-form");
    if (studentForm) {
        studentForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            if (!state.isAdmin) return;
            const btn = studentForm.querySelector('button[type="submit"]');
            if (btn) btn.disabled = true;

            try {
                const id = getElement("student-id").value;
                const photoFile = getElement("student-photo").files?.[0];
                const selectedPhotoFile =
                    state.croppedFiles["student-photo"] || photoFile;
                const existing = id ? getStudentById(id) : null;
                let avatarUrl = existing?.avatar_url || "";

                if (selectedPhotoFile) {
                    avatarUrl = (await uploadMediaFile(selectedPhotoFile, "avatars")).url;
                    delete state.croppedFiles["student-photo"];
                }

                const payload = {
                    full_name: getElement("student-fullname").value.trim(),
                    username: getElement("student-username").value.trim(),
                    email: getElement("student-email").value.trim() || null,
                    role: getElement("student-role").value || "member",
                    nickname: getElement("student-nickname").value.trim(),
                    note: getElement("student-note").value.trim(),
                    avatar_url: avatarUrl
                };

                if (id) {
                    const { data, error } = await supabaseClient
                        .from("students")
                        .update(payload)
                        .eq("id", id)
                        .select()
                        .single();
                    if (error) throw error;
                    state.students = state.students.map((s) => (s.id === id ? data : s));
                    if (payload.role === "representative") {
                        await supabaseClient
                            .from("settings")
                            .upsert({ key: "representative_id", value: data.id });
                        state.settings.representative_id = data.id;
                    }
                    showToast(t("Şagird yeniləndi!", "Student updated!"));
                } else {
                    const pw = getElement("student-password").value;
                    if (pw && !payload.email) {
                        throw new Error(t("Şifrə ilə hesab yaratmaq üçün email daxil edin.", "Enter an email address to create an account with a password."));
                    }

                    let data = null;
                    if (pw) {
                        const { data: sessionData, error: sessionError } =
                            await supabaseClient.auth.getSession();
                        if (sessionError || !sessionData?.session?.access_token) {
                            throw new Error(t("Admin sessiyası tapılmadı. Çıxıb yenidən daxil olun.", "Admin session not found. Sign out and sign in again."));
                        }

                        const { data: functionData, error: functionError } =
                            await supabaseClient.functions.invoke("create-student", {
                                headers: {
                                    Authorization: `Bearer ${sessionData.session.access_token}`
                                },
                                body: {
                                    ...payload,
                                    password: pw
                                }
                            });

                        if (functionError) {
                            const details = await getFunctionErrorMessage(functionError);
                            throw new Error(
                                details
                                    ? t(`Auth hesabı yaradıla bilmədi: ${details}`, `The Auth account could not be created: ${details}`)
                                    : t(
                                        "Auth hesabı yaradıla bilmədi. Edge Function layihədə deploy olunub və açıqdırsa yenidən yoxlayın.",
                                        "The Auth account could not be created. Make sure the Edge Function is deployed and try again."
                                    )
                            );
                        }

                        data = functionData?.student;
                        if (!data) {
                            const functionErrorDetails =
                                functionData?.error ||
                                functionData?.message ||
                                "";
                            throw new Error(
                                functionErrorDetails
                                    ? t(`Auth hesabı yaradıla bilmədi: ${functionErrorDetails}`, `The Auth account could not be created: ${functionErrorDetails}`)
                                    : t("Auth hesabı yarandı, lakin şagird profili qaytarılmadı.", "The Auth account was created, but the student profile was not returned.")
                            );
                        }
                    } else {
                        const { data: inserted, error: insertError } = await supabaseClient
                            .from("students")
                            .insert(payload)
                            .select()
                            .single();
                        if (insertError) throw insertError;
                        data = inserted;
                    }

                    state.students.push(data);
                    if (payload.role === "representative" && data?.id) {
                        await supabaseClient
                            .from("settings")
                            .upsert({ key: "representative_id", value: data.id });
                        state.settings.representative_id = data.id;
                    }
                    showToast(
                        pw
                            ? t("Şagird və giriş hesabı uğurla yaradıldı!", "Student and login account created successfully!")
                            : t("Şagird əlavə edildi!", "Student added!")
                    );
                }

                closeModal("student-modal");
                renderAllPages();
            } catch (error) {
                console.error("Student save error:", error);
                showToast(error.message || t("Xəta baş verdi.", "Save failed."), "error");
            } finally {
                if (btn) btn.disabled = false;
            }
        });
    }

    // Teacher form
    const teacherForm = getElement("teacher-form");
    if (teacherForm) {
        teacherForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            if (!state.isAdmin) return;
            const btn = teacherForm.querySelector('button[type="submit"]');
            if (btn) btn.disabled = true;

            try {
                const id = getElement("teacher-id").value;
                const photoFile = getElement("teacher-photo-input").files?.[0];
                const selectedPhotoFile =
                    state.croppedFiles["teacher-photo-input"] || photoFile;
                const existing = id ? getTeacherById(id) : null;
                let photoUrl = existing?.photo_url || "";
                if (selectedPhotoFile) {
                    photoUrl = (await uploadMediaFile(selectedPhotoFile, "teachers")).url;
                    delete state.croppedFiles["teacher-photo-input"];
                }

                const payload = {
                    full_name: getElement("teacher-fullname").value.trim(),
                    subject: getElement("teacher-subject-input").value.trim(),
                    description: getElement("teacher-note-input").value.trim(),
                    photo_url: photoUrl
                };

                if (id) {
                    const { data, error } = await supabaseClient
                        .from("teachers")
                        .update(payload)
                        .eq("id", id)
                        .select()
                        .single();
                    if (error) throw error;
                    state.teachers = state.teachers.map((tc) => (tc.id === id ? data : tc));
                    showToast(t("Müəllim yeniləndi!", "Teacher updated!"));
                } else {
                    const { data, error } = await supabaseClient
                        .from("teachers")
                        .insert(payload)
                        .select()
                        .single();
                    if (error) throw error;
                    state.teachers.push(data);
                    showToast(t("Müəllim əlavə edildi!", "Teacher added!"));
                }

                closeModal("teacher-modal");
                renderAllPages();
            } catch (error) {
                console.error("Teacher save error:", error);
                showToast(error.message || t("Xəta baş verdi.", "Save failed."), "error");
            } finally {
                if (btn) btn.disabled = false;
            }
        });
    }

    // Theme form
    const themeForm = getElement("theme-form");
    if (themeForm) {
        themeForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            if (!state.isAdmin) return;
            const btn = themeForm.querySelector('button[type="submit"]');
            if (btn) btn.disabled = true;

            try {
                const id = getElement("theme-id").value;
                const coverFile = getElement("theme-cover").files?.[0];
                const selectedCoverFile =
                    state.croppedFiles["theme-cover"] || coverFile;
                const existing = id ? getThemeById(id) : null;
                let coverUrl = existing?.cover_url || "";
                if (selectedCoverFile) {
                    coverUrl = (await uploadMediaFile(selectedCoverFile, "themes")).url;
                    delete state.croppedFiles["theme-cover"];
                }

                const payload = {
                    name: getElement("theme-name").value.trim(),
                    description: getElement("theme-description").value.trim(),
                    visibility: getElement("theme-visibility").value || "public",
                    cover_url: coverUrl
                };

                if (id) {
                    const { data, error } = await supabaseClient
                        .from("themes")
                        .update(payload)
                        .eq("id", id)
                        .select()
                        .single();
                    if (error) throw error;
                    state.themes = state.themes.map((th) => (th.id === id ? data : th));
                    showToast(t("Tema yeniləndi!", "Theme updated!"));
                } else {
                    const { data, error } = await supabaseClient
                        .from("themes")
                        .insert(payload)
                        .select()
                        .single();
                    if (error) throw error;
                    state.themes.unshift(data);
                    showToast(t("Tema yaradıldı!", "Theme created!"));
                }

                closeModal("theme-modal");
                renderAllPages();
            } catch (error) {
                console.error("Theme save error:", error);
                showToast(error.message || t("Xəta baş verdi.", "Save failed."), "error");
            } finally {
                if (btn) btn.disabled = false;
            }
        });
    }

    // Memory (timeline) form
    const memoryForm = getElement("memory-form");
    if (memoryForm) {
        memoryForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            if (!state.isAdmin) return;
            const btn = memoryForm.querySelector('button[type="submit"]');
            if (btn) btn.disabled = true;

            try {
                const id = getElement("memory-id").value;
                const payload = {
                    year_label: getElement("memory-year").value.trim(),
                    title: getElement("memory-title").value.trim(),
                    description: getElement("memory-description").value.trim(),
                    sort_order: Number(getElement("memory-order").value) || 0
                };

                if (id) {
                    const { data, error } = await supabaseClient
                        .from("memories")
                        .update(payload)
                        .eq("id", id)
                        .select()
                        .single();
                    if (error) throw error;
                    state.memories = state.memories.map((m) => (m.id === id ? data : m));
                    showToast(t("Hadisə yeniləndi!", "Event updated!"));
                } else {
                    const { data, error } = await supabaseClient
                        .from("memories")
                        .insert(payload)
                        .select()
                        .single();
                    if (error) throw error;
                    state.memories.push(data);
                    showToast(t("Hadisə əlavə edildi!", "Event added!"));
                }

                closeModal("memory-modal");
                renderAllPages();
            } catch (error) {
                console.error("Memory save error:", error);
                showToast(error.message || t("Xəta baş verdi.", "Save failed."), "error");
            } finally {
                if (btn) btn.disabled = false;
            }
        });
    }

    // Award form
    const awardForm = getElement("award-form");
    if (awardForm) {
        awardForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            if (!state.isAdmin) return;
            const btn = awardForm.querySelector('button[type="submit"]');
            if (btn) btn.disabled = true;

            try {
                const id = getElement("award-id").value;
                const payload = {
                    icon: getElement("award-icon").value.trim() || "🏆",
                    title: getElement("award-title").value.trim(),
                    description: getElement("award-description").value.trim()
                };

                if (id) {
                    const { data, error } = await supabaseClient
                        .from("awards")
                        .update(payload)
                        .eq("id", id)
                        .select()
                        .single();
                    if (error) throw error;
                    state.awards = state.awards.map((a) => (a.id === id ? data : a));
                    showToast(t("Mükafat yeniləndi!", "Award updated!"));
                } else {
                    const { data, error } = await supabaseClient
                        .from("awards")
                        .insert(payload)
                        .select()
                        .single();
                    if (error) throw error;
                    state.awards.unshift(data);
                    showToast(t("Mükafat əlavə edildi!", "Award added!"));
                }

                closeModal("award-modal");
                renderAllPages();
            } catch (error) {
                console.error("Award save error:", error);
                showToast(error.message || t("Xəta baş verdi.", "Save failed."), "error");
            } finally {
                if (btn) btn.disabled = false;
            }
        });
    }

    // Settings form
    const settingsForm = getElement("admin-settings-form");
    if (settingsForm) {
        settingsForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            if (!state.isAdmin) return;
            const btn = settingsForm.querySelector('button[type="submit"]');
            if (btn) btn.disabled = true;

            try {
                const gradRaw = getElement("setting-graduation-date").value;
                const nyRaw = getElement("setting-new-year-date").value;

                await Promise.all([
                    saveSettingPair("class_name", getElement("setting-class-name").value.trim() || "11Z"),
                    saveSettingPair("est_year", getElement("setting-est-year").value.trim() || "2024"),
                    saveSettingPair("class_teacher_id", getElement("setting-teacher-id").value || ""),
                    saveSettingPair("representative_id", getElement("setting-representative-id").value || ""),
                    saveSettingPair("graduation_date", gradRaw ? new Date(gradRaw).toISOString() : ""),
                    saveSettingPair("new_year_date", nyRaw ? new Date(nyRaw).toISOString() : "")
                ]);

                const homeImageFile = getElement("setting-home-image").files?.[0];
                const selectedHomeImage =
                    state.croppedFiles["setting-home-image"] || homeImageFile;
                if (selectedHomeImage) {
                    const uploaded = await uploadMediaFile(selectedHomeImage, "settings");
                    await saveSettingPair("home_image", uploaded.url);
                    delete state.croppedFiles["setting-home-image"];
                }

                renderAllPages();
                showToast(t("Ayarlar yadda saxlanıldı!", "Settings saved!"));
            } catch (error) {
                console.error("Settings save error:", error);
                showToast(error.message || t("Ayarlar saxlanılmadı.", "Failed to save settings."), "error");
            } finally {
                if (btn) btn.disabled = false;
            }
        });
    }
}

/* =========================================
   24. DELEGATED INTERACTIONS
========================================= */

function setupDelegatedEvents() {
    document.addEventListener("click", (event) => {
        const openProfileEl = event.target.closest("[data-open-profile]");
        if (openProfileEl && openProfileEl.dataset.openProfile) {
            event.preventDefault();
            openProfile(openProfileEl.dataset.openProfile);
            return;
        }

        const openPostEl = event.target.closest("[data-open-post]");
        if (openPostEl && openPostEl.dataset.openPost) {
            if (event.target.closest("video[controls]")) {
                return;
            }
            event.preventDefault();
            let scope = null;
            if (openPostEl.dataset.lightboxScope) {
                try {
                    scope = JSON.parse(openPostEl.dataset.lightboxScope);
                } catch (_) {
                    scope = null;
                }
            }
            openPostDetail(openPostEl.dataset.openPost, scope);
            return;
        }

        const openThemeEl = event.target.closest("[data-open-theme]");
        if (openThemeEl && openThemeEl.dataset.openTheme) {
            event.preventDefault();
            renderThemeDetailPage(openThemeEl.dataset.openTheme);
            showPage("theme-detail");
            return;
        }

        const likeEl = event.target.closest("[data-toggle-like]");
        if (likeEl) {
            event.preventDefault();
            toggleLike(likeEl.dataset.toggleLike);
            return;
        }

        const editPostEl = event.target.closest("[data-edit-post]");
        if (editPostEl) {
            event.preventDefault();
            openUploadModal(editPostEl.dataset.editPost);
            return;
        }

        const deletePostEl = event.target.closest("[data-delete-post]");
        if (deletePostEl) {
            event.preventDefault();
            deletePost(deletePostEl.dataset.deletePost);
            return;
        }

        const deleteCommentEl = event.target.closest("[data-delete-comment]");
        if (deleteCommentEl) {
            event.preventDefault();
            deleteComment(deleteCommentEl.dataset.deleteComment);
            return;
        }

        if (!state.isAdmin) return;

        const editStudent = event.target.closest("[data-admin-edit-student]");
        if (editStudent) return openAdminStudentModal(editStudent.dataset.adminEditStudent);

        const delStudent = event.target.closest("[data-admin-delete-student]");
        if (delStudent) {
            const id = delStudent.dataset.adminDeleteStudent;
            return confirmAction(t("Bu şagirdi silmək istəyirsiniz?", "Delete this student?"), async () => {
                const { error } = await supabaseClient.from("students").delete().eq("id", id);
                if (error) return showToast(t("Silinmədi.", "Delete failed."), "error");
                state.students = state.students.filter((s) => s.id !== id);
                renderAllPages();
                showToast(t("Şagird silindi.", "Student deleted."));
            });
        }

        const editTeacher = event.target.closest("[data-admin-edit-teacher]");
        if (editTeacher) return openAdminTeacherModal(editTeacher.dataset.adminEditTeacher);

        const delTeacher = event.target.closest("[data-admin-delete-teacher]");
        if (delTeacher) {
            const id = delTeacher.dataset.adminDeleteTeacher;
            return confirmAction(t("Bu müəllimi silmək istəyirsiniz?", "Delete this teacher?"), async () => {
                const { error } = await supabaseClient.from("teachers").delete().eq("id", id);
                if (error) return showToast(t("Silinmədi.", "Delete failed."), "error");
                state.teachers = state.teachers.filter((tc) => tc.id !== id);
                renderAllPages();
                showToast(t("Müəllim silindi.", "Teacher deleted."));
            });
        }

        const editTheme = event.target.closest("[data-admin-edit-theme]");
        if (editTheme) return openAdminThemeModal(editTheme.dataset.adminEditTheme);

        const delTheme = event.target.closest("[data-admin-delete-theme]");
        if (delTheme) {
            const id = delTheme.dataset.adminDeleteTheme;
            return confirmAction(t("Bu temanı silmək istəyirsiniz?", "Delete this theme?"), async () => {
                const { error } = await supabaseClient.from("themes").delete().eq("id", id);
                if (error) return showToast(t("Silinmədi.", "Delete failed."), "error");
                state.themes = state.themes.filter((th) => th.id !== id);
                state.themeItems = state.themeItems.filter((ti) => ti.theme_id !== id);
                renderAllPages();
                showToast(t("Tema silindi.", "Theme deleted."));
            });
        }

        const editMemory = event.target.closest("[data-admin-edit-memory]");
        if (editMemory) return openAdminMemoryModal(editMemory.dataset.adminEditMemory);

        const delMemory = event.target.closest("[data-admin-delete-memory]");
        if (delMemory) {
            const id = delMemory.dataset.adminDeleteMemory;
            return confirmAction(t("Bu hadisəni silmək istəyirsiniz?", "Delete this event?"), async () => {
                const { error } = await supabaseClient.from("memories").delete().eq("id", id);
                if (error) return showToast(t("Silinmədi.", "Delete failed."), "error");
                state.memories = state.memories.filter((m) => m.id !== id);
                renderAllPages();
                showToast(t("Hadisə silindi.", "Event deleted."));
            });
        }

        const editAward = event.target.closest("[data-admin-edit-award]");
        if (editAward) return openAdminAwardModal(editAward.dataset.adminEditAward);

        const delAward = event.target.closest("[data-admin-delete-award]");
        if (delAward) {
            const id = delAward.dataset.adminDeleteAward;
            return confirmAction(t("Bu mükafatı silmək istəyirsiniz?", "Delete this award?"), async () => {
                const { error } = await supabaseClient.from("awards").delete().eq("id", id);
                if (error) return showToast(t("Silinmədi.", "Delete failed."), "error");
                state.awards = state.awards.filter((a) => a.id !== id);
                renderAllPages();
                showToast(t("Mükafat silindi.", "Award deleted."));
            });
        }

        const delLetter = event.target.closest("[data-admin-delete-letter]");
        if (delLetter) {
            const id = delLetter.dataset.adminDeleteLetter;
            return confirmAction(t("Bu məktubu silmək istəyirsiniz?", "Delete this letter?"), async () => {
                const { error } = await supabaseClient.from("letters").delete().eq("id", id);
                if (error) return showToast(t("Silinmədi.", "Delete failed."), "error");
                state.letters = state.letters.filter((l) => l.id !== id);
                renderAllPages();
                showToast(t("Məktub silindi.", "Letter deleted."));
            });
        }
    });

    // Search & filter controls
    const studentSearch = getElement("student-search");
    if (studentSearch) {
        studentSearch.addEventListener("input", () => renderHomeStudents(studentSearch.value));
    }

    const membersSearch = getElement("members-search");
    if (membersSearch) {
        membersSearch.addEventListener("input", () => renderMembersPage(membersSearch.value));
    }

    const anotherMemoryBtn = getElement("another-memory-btn");
    if (anotherMemoryBtn) {
        anotherMemoryBtn.addEventListener("click", () => renderRandomMemory(true));
    }

    $$("[data-memory-filter]").forEach((btn) => {
        btn.addEventListener("click", () => {
            state.memoryFilter = btn.dataset.memoryFilter;
            $$("[data-memory-filter]").forEach((b) => b.classList.toggle("active", b === btn));
            renderMemoriesPage();
        });
    });

    $$("[data-gallery-filter]").forEach((btn) => {
        btn.addEventListener("click", () => {
            state.galleryFilter = btn.dataset.galleryFilter;
            $$("[data-gallery-filter]").forEach((b) => b.classList.toggle("active", b === btn));
            renderGalleryPage();
        });
    });
}

/* =========================================
   25. LANGUAGE TOGGLE (AZ / EN)
========================================= */

function applyLanguage() {
    document.documentElement.lang = state.language;

    const toggle = getElement("language-toggle");
    if (toggle) {
        toggle.innerHTML =
            state.language === "en"
                ? `<span style="opacity:.55">AZ</span> <span>|</span> <strong>EN</strong>`
                : `<strong>AZ</strong> <span>|</span> <span style="opacity:.55">EN</span>`;
    }

    const navLabels = {
        home: t("Ana səhifə", "Home"),
        members: t("Şagirdlər", "Members"),
        memories: t("Xatirələr", "Memories"),
        gallery: t("Qalereya", "Gallery"),
        letters: t("Məktublar", "Letters"),
        "new-year": t("Yeni il", "New Year"),
        graduation: t("Məzuniyyət", "Graduation"),
        admin: "Admin"
    };

    Object.entries(navLabels).forEach(([key, label]) => {
        $$(`.main-nav [data-page-link="${key}"], .footer-links [data-page-link="${key}"]`).forEach(
            (el) => {
                el.textContent = label;
            }
        );
    });

    const themeTrigger = getElement("themes-dropdown-trigger");
    if (themeTrigger) {
        themeTrigger.innerHTML = `★ ${t("Temalar", "Themes")} <span>⌄</span>`;
    }

    const setHeading = (selector, text) => {
        const el = $(selector);
        if (el) el.textContent = text;
    };

    setHeading("#page-members .page-heading h1", t("Sinif üzvləri", "Class Members"));
    setHeading("#page-memories .page-heading h1", t("Xatirələr", "Memories"));
    setHeading("#page-gallery .page-heading h1", t("Qalereya", "Gallery"));
    setHeading("#page-letters .page-heading h1", t("Gələcəyə məktub", "Letter to the Future"));
    setHeading("#page-themes .page-heading h1", t("Temalar", "Themes"));
    setHeading("#page-admin .admin-page-heading h1", t("Admin paneli", "Admin Panel"));
    setHeading("#another-memory-btn", t("Başqa xatirə ↗", "Another memory ↗"));
    setHeading("#edit-profile-btn", t("Profili redaktə et", "Edit profile"));
    setHeading("#profile-upload-btn", t("+ Şəkil paylaş", "+ Share photo"));

    const homeCta = $("#page-home .hero-content .btn-gold");
    if (homeCta) homeCta.textContent = t("Sinfimizi kəşf et →", "Explore our class →");

    const memAll = $('[data-memory-filter="all"]');
    const memPhoto = $('[data-memory-filter="photo"]');
    const memVideo = $('[data-memory-filter="video"]');
    if (memAll) memAll.textContent = t("Hamısı", "All");
    if (memPhoto) memPhoto.textContent = t("Şəkillər", "Photos");
    if (memVideo) memVideo.textContent = t("Videolar", "Videos");

    const galAll = $('[data-gallery-filter="all"]');
    const galPhoto = $('[data-gallery-filter="photo"]');
    const galVideo = $('[data-gallery-filter="video"]');
    if (galAll) galAll.textContent = t("Hamısı", "All");
    if (galPhoto) galPhoto.textContent = t("Fotolar", "Photos");
    if (galVideo) galVideo.textContent = t("Videolar", "Videos");
}

function setupLanguageToggle() {
    const toggle = getElement("language-toggle");
    if (toggle) toggle.remove();
}

/* =========================================
   26. INITIAL EVENT SETUP & BOOTSTRAP
========================================= */

function setupInitialEvents() {
    setupAuthentication();
    setupChatEvents();
    setupImageCropEvents();
    setupModalEvents();
    setupNavigation();
    setupProfileEvents();
    setupUploadEvents();
    setupLetterEvents();
    setupAdminEvents();
    setupDelegatedEvents();
    setupLanguageToggle();

    setText("current-year", new Date().getFullYear());

    const backToTop = getElement("back-to-top");
    if (backToTop) {
        backToTop.addEventListener("click", () => {
            window.scrollTo({ top: 0, behavior: "smooth" });
        });
        window.addEventListener("scroll", () => {
            backToTop.classList.toggle("visible", window.scrollY > 400);
        });
    }
}

document.addEventListener("DOMContentLoaded", async () => {
    setupInitialEvents();
    applyLanguage();

    if (!supabaseClient) {
        hideLoadingScreen();
        showToast(
            t("Supabase API məlumatları əlavə edilməyib.", "Supabase API credentials are missing."),
            "error"
        );
        return;
    }

    try {
        const { data } = await supabaseClient.auth.getSession();

        if (data?.session) {
            const user = data.session.user;
            const { data: student } = await supabaseClient
                .from("students")
                .select("*")
                .eq("auth_id", user.id)
                .maybeSingle();

            if (student) {
                state.user = user;
                state.student = student;
                state.isGuest = false;
                state.isAdmin =
                    student.role === "admin" ||
                    user.app_metadata?.role === "admin";

                await startApplication();
                return;
            }

            await supabaseClient.auth.signOut();
        }

        hideLoadingScreen();
    } catch (error) {
        console.error("Initialization error:", error);
        hideLoadingScreen();
        showToast(
            t("Sayt başladılarkən xəta baş verdi.", "An error occurred while starting the app."),
            "error"
        );
    }
});
