// src/js/auth.js
import { Validators } from "./validators.js";
import { Store } from "./store.js";

const USERS_KEY = "restro_users_v1";
const CURRENT_USER_KEY = "restro_current_user_v1";
const CURRENT_ADMIN_KEY = "restro_current_admin_v1";
const ADMIN_SESSION_MIRROR_KEY = "qasr_admin_session_v1";
const CODE_KEY = "restro_otp_codes_v1";

const EMAILJS_CONFIG = {
  publicKey: "67ZSdUD-HzRRg5F0h",
  serviceId: "service_n1481wf",
  templateId: "template_x7ppzun",
};

function getUsers() {
  return JSON.parse(localStorage.getItem(USERS_KEY) || "[]");
}

function saveUsers(users) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

function getCodes() {
  return JSON.parse(localStorage.getItem(CODE_KEY) || "{}");
}

function saveCodes(codes) {
  localStorage.setItem(CODE_KEY, JSON.stringify(codes));
}

function getAdminsList() {
  return Store.getAdmins() || [];
}

function writeAdminSession(admin) {
  const cleanEmail = String(admin.email || "")
    .trim()
    .toLowerCase();
  sessionStorage.setItem(CURRENT_ADMIN_KEY, cleanEmail);
  try {
    localStorage.setItem(
      ADMIN_SESSION_MIRROR_KEY,
      JSON.stringify({
        email: cleanEmail,
        role: "admin",
        loggedInAt: Date.now(),
      }),
    );
  } catch {
    // ignore storage quota errors
  }
}

function clearAdminSessionStorage() {
  sessionStorage.removeItem(CURRENT_ADMIN_KEY);
  try {
    localStorage.removeItem(ADMIN_SESSION_MIRROR_KEY);
  } catch {
    // ignore storage errors
  }
}

export const Auth = {
  // --- FIREBASE-SYNCED ADMIN AUTH & MANAGEMENT ---
  getAllAdmins() {
    return getAdminsList();
  },

  getCurrentAdmin() {
    const email = String(sessionStorage.getItem(CURRENT_ADMIN_KEY) || "")
      .trim()
      .toLowerCase();
    if (!email) return null;

    const admins = getAdminsList();
    const matched = admins.find(
      (a) => String(a.email || "").toLowerCase() === email,
    );
    if (matched) return matched;

    // Agar admins list loaded hai aur email us mein nahi hai to stale session saaf karo
    if (admins.length > 0) {
      clearAdminSessionStorage();
    }
    return null;
  },

  async loginAdmin(email, password) {
    const cleanEmail = String(email || "")
      .trim()
      .toLowerCase();
    const admins = getAdminsList();
    const matched = admins.find(
      (a) => a.email.toLowerCase() === cleanEmail && a.password === password,
    );
    if (matched) {
      writeAdminSession(matched);
      return { ok: true, admin: matched };
    }
    return { ok: false, msg: "Invalid admin email or password." };
  },

  isAdminLoggedIn() {
    const email = String(sessionStorage.getItem(CURRENT_ADMIN_KEY) || "")
      .trim()
      .toLowerCase();
    if (!email) return false;

    const admins = getAdminsList();
    // Agar admins list abhi empty hai (initial sync), to session key ko temporary allow rakho
    if (admins.length === 0) return true;

    return admins.some((a) => String(a.email || "").toLowerCase() === email);
  },

  logoutAdmin() {
    clearAdminSessionStorage();
  },

  verifyCurrentAdminPassword(password) {
    const current = this.getCurrentAdmin();
    if (!current)
      return { ok: false, msg: "Admin session expired. Please log in again." };
    if (current.password !== password) {
      return { ok: false, msg: "Current admin password is incorrect." };
    }
    return { ok: true, admin: current };
  },

  async addNewAdmin({ currentAdminPassword, name, email, password }) {
    const authCheck = this.verifyCurrentAdminPassword(currentAdminPassword);
    if (!authCheck.ok) return authCheck;

    const nameCheck = Validators.validateName(name);
    if (!nameCheck.ok) return nameCheck;

    const emailCheck = Validators.validateEmail(email);
    if (!emailCheck.ok) return emailCheck;

    const pwCheck = Validators.validatePassword(password);
    if (!pwCheck.ok) return pwCheck;

    const admins = getAdminsList();
    if (admins.some((a) => a.email.toLowerCase() === emailCheck.value)) {
      return { ok: false, msg: "An admin with this email already exists." };
    }

    const newAdmin = {
      id: "adm_" + Date.now(),
      name: nameCheck.value,
      email: emailCheck.value,
      password: pwCheck.value,
      role: "Admin",
    };

    await Store.addAdmin(newAdmin);
    return {
      ok: true,
      msg: `New admin "${newAdmin.name}" (${newAdmin.email}) synced to Firebase!`,
      admin: newAdmin,
    };
  },

  async changeCurrentAdminEmail({
    currentAdminPassword,
    newEmail,
    verificationCode,
  }) {
    const authCheck = this.verifyCurrentAdminPassword(currentAdminPassword);
    if (!authCheck.ok) return authCheck;

    const emailCheck = Validators.validateEmail(newEmail);
    if (!emailCheck.ok) return emailCheck;

    const admins = getAdminsList();
    if (
      admins.some(
        (a) =>
          a.email.toLowerCase() === emailCheck.value &&
          a.id !== authCheck.admin.id,
      )
    ) {
      return {
        ok: false,
        msg: "That email is already assigned to another admin.",
      };
    }

    const codeCheck = this.verifyCode(
      emailCheck.value,
      verificationCode,
      "admin-email-change",
    );
    if (!codeCheck.ok) return codeCheck;

    await Store.updateAdmin(authCheck.admin.id, { email: emailCheck.value });
    writeAdminSession({ email: emailCheck.value });
    this.clearCode(emailCheck.value, "admin-email-change");

    return {
      ok: true,
      msg: `Admin email updated to ${emailCheck.value} across devices!`,
    };
  },

  async removeAdmin(targetAdminId, currentAdminPassword) {
    const authCheck = this.verifyCurrentAdminPassword(currentAdminPassword);
    if (!authCheck.ok) return authCheck;

    const admins = getAdminsList();
    if (admins.length <= 1) {
      return {
        ok: false,
        msg: "Cannot remove the only remaining admin account.",
      };
    }

    const target = admins.find((a) => a.id === targetAdminId);
    if (!target) return { ok: false, msg: "Admin account not found." };

    await Store.deleteAdmin(targetAdminId);

    if (target.id === authCheck.admin.id) {
      this.logoutAdmin();
      return {
        ok: true,
        loggedOutSelf: true,
        msg: "Your admin account was removed.",
      };
    }

    return { ok: true, msg: `Removed admin ${target.email}.` };
  },

  // --- REAL EMAILJS VERIFICATION CODES ---
  async sendVerificationCode(targetEmail, purpose = "reset") {
    const check = Validators.validateEmail(targetEmail);
    if (!check.ok) return { ok: false, msg: check.msg };

    if (
      !EMAILJS_CONFIG.publicKey ||
      EMAILJS_CONFIG.publicKey.startsWith("YOUR_")
    ) {
      return {
        ok: false,
        msg: "EmailJS keys not configured in src/js/auth.js yet.",
      };
    }

    if (purpose === "admin-reset") {
      const exists = getAdminsList().some(
        (a) => a.email.toLowerCase() === check.value,
      );
      if (!exists) {
        return {
          ok: false,
          msg: "Email does not match any registered Admin account.",
        };
      }
    }

    if (purpose === "admin-email-change") {
      const exists = getAdminsList().some(
        (a) => a.email.toLowerCase() === check.value,
      );
      if (exists) {
        return {
          ok: false,
          msg: "This email is already used by an admin account.",
        };
      }
    }

    if (purpose === "user-reset") {
      const exists = getUsers().some((u) => u.email === check.value);
      if (!exists) {
        return { ok: false, msg: "No customer account found with this email." };
      }
    }

    const code = String(Math.floor(100000 + Math.random() * 900000));

    try {
      const res = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          service_id: EMAILJS_CONFIG.serviceId,
          template_id: EMAILJS_CONFIG.templateId,
          user_id: EMAILJS_CONFIG.publicKey,
          template_params: {
            to_email: check.value,
            otp_code: code,
          },
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || "Failed to send email");
      }

      const codes = getCodes();
      codes[`${purpose}:${check.value}`] = {
        code,
        expiresAt: Date.now() + 10 * 60 * 1000,
      };
      saveCodes(codes);

      return {
        ok: true,
        msg: `Verification code sent to ${check.value}. Check your inbox/spam.`,
      };
    } catch (err) {
      return {
        ok: false,
        msg: `Could not send email (${err.message}). Verify your EmailJS credentials.`,
      };
    }
  },

  verifyCode(targetEmail, code, purpose = "reset") {
    const cleanEmail = String(targetEmail || "")
      .trim()
      .toLowerCase();
    const codes = getCodes();
    const entry = codes[`${purpose}:${cleanEmail}`];
    if (!entry)
      return {
        ok: false,
        msg: 'No code requested for this email. Click "Send Code" first.',
      };
    if (Date.now() > entry.expiresAt)
      return { ok: false, msg: "Code expired. Request a new one." };
    if (entry.code !== String(code || "").trim())
      return { ok: false, msg: "Incorrect verification code." };
    return { ok: true };
  },

  clearCode(targetEmail, purpose = "reset") {
    const cleanEmail = String(targetEmail || "")
      .trim()
      .toLowerCase();
    const codes = getCodes();
    delete codes[`${purpose}:${cleanEmail}`];
    saveCodes(codes);
  },

  async resetAdminPassword(email, code, newPassword) {
    const cleanEmail = String(email || "")
      .trim()
      .toLowerCase();
    const admins = getAdminsList();
    const target = admins.find((a) => a.email.toLowerCase() === cleanEmail);
    if (!target) {
      return { ok: false, msg: "Email does not match any Admin account." };
    }

    const pwCheck = Validators.validatePassword(newPassword);
    if (!pwCheck.ok) return pwCheck;

    const codeCheck = this.verifyCode(cleanEmail, code, "admin-reset");
    if (!codeCheck.ok) return codeCheck;

    await Store.updateAdmin(target.id, { password: pwCheck.value });
    this.clearCode(cleanEmail, "admin-reset");
    return {
      ok: true,
      msg: "Admin password updated in Firebase! Please log in.",
    };
  },

  // --- CUSTOMER USER AUTH ---
  signupUser({ name, email, phone, address, password }) {
    const nameCheck = Validators.validateName(name);
    if (!nameCheck.ok) return nameCheck;

    const emailCheck = Validators.validateEmail(email);
    if (!emailCheck.ok) return emailCheck;

    const phoneCheck = Validators.validatePhone(phone);
    if (!phoneCheck.ok) return phoneCheck;

    const addrCheck = Validators.validateAddress(address);
    if (!addrCheck.ok) return addrCheck;

    const pwCheck = Validators.validatePassword(password);
    if (!pwCheck.ok) return pwCheck;

    const users = getUsers();
    if (users.some((u) => u.email === emailCheck.value)) {
      return {
        ok: false,
        msg: "This email is already registered. Please log in instead.",
      };
    }

    const newUser = {
      id: "usr_" + Date.now(),
      name: nameCheck.value,
      email: emailCheck.value,
      phone: phoneCheck.value,
      address: addrCheck.value,
      password: pwCheck.value,
    };

    users.push(newUser);
    saveUsers(users);
    localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(newUser));
    return { ok: true, user: newUser };
  },

  loginUser(email, password) {
    const emailCheck = Validators.validateEmail(email);
    if (!emailCheck.ok) return emailCheck;

    const user = getUsers().find((u) => u.email === emailCheck.value);
    if (!user)
      return {
        ok: false,
        msg: "No account found with this email. Please sign up.",
      };
    if (user.password !== password)
      return { ok: false, msg: "Incorrect password." };

    localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(user));
    return { ok: true, user };
  },

  resetUserPassword(email, code, newPassword) {
    const emailCheck = Validators.validateEmail(email);
    if (!emailCheck.ok) return emailCheck;

    const pwCheck = Validators.validatePassword(newPassword);
    if (!pwCheck.ok) return pwCheck;

    const users = getUsers();
    const idx = users.findIndex((u) => u.email === emailCheck.value);
    if (idx === -1)
      return { ok: false, msg: "No user account found with that email." };

    const codeCheck = this.verifyCode(emailCheck.value, code, "user-reset");
    if (!codeCheck.ok) return codeCheck;

    users[idx].password = pwCheck.value;
    saveUsers(users);
    this.clearCode(emailCheck.value, "user-reset");
    return {
      ok: true,
      msg: "Password reset! Please log in with your new password.",
    };
  },

  getCurrentUser() {
    return JSON.parse(localStorage.getItem(CURRENT_USER_KEY) || "null");
  },

  logoutUser() {
    localStorage.removeItem(CURRENT_USER_KEY);
  },
};
