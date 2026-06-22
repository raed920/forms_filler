// Injected into every page. Detects form fields and fills the ones we
// recognize from the stored profile.

interface Profile {
  fullName: string;
  email: string;
  age: string;
  birthDate: string; // YYYY-MM-DD
}

const DEFAULT_PROFILE: Profile = {
  fullName: "Raid Almousa",
  email: "raedalmousa3@gmail.com",
  age: "25",
  birthDate: "2000-01-01",
};

async function getProfile(): Promise<Profile> {
  const stored = await chrome.storage.local.get("profile");
  return (stored.profile as Profile) ?? DEFAULT_PROFILE;
}

interface DetectedField {
  element: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
  label: string;
}

function getLabelText(el: Element): string {
  const id = el.getAttribute("id");
  if (id) {
    const labelEl = document.querySelector(`label[for="${CSS.escape(id)}"]`);
    if (labelEl?.textContent) return labelEl.textContent.trim();
  }
  const ariaLabel = el.getAttribute("aria-label");
  if (ariaLabel) return ariaLabel.trim();
  const placeholder = el.getAttribute("placeholder");
  if (placeholder) return placeholder.trim();
  const name = el.getAttribute("name");
  if (name) return name.trim();
  return "";
}

function detectFields(): DetectedField[] {
  const elements = document.querySelectorAll<
    HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
  >("input, textarea, select");

  const fields: DetectedField[] = [];
  for (const element of elements) {
    if (element instanceof HTMLInputElement) {
      const skipTypes = ["hidden", "submit", "button", "password"];
      if (skipTypes.includes(element.type)) continue;
    }
    fields.push({ element, label: getLabelText(element) });
  }
  return fields;
}

// Very simple keyword matching for step 1. We'll replace this with an LLM
// call in a later step.
function matchProfileKey(label: string): keyof Profile | null {
  const text = label.toLowerCase();
  if (text.includes("name")) return "fullName";
  if (text.includes("email")) return "email";
  if (text.includes("age")) return "age";
  if (text.includes("birth") || text.includes("dob")) return "birthDate";
  return null;
}

function fillField(field: DetectedField, value: string): void {
  field.element.value = value;
  // Many sites listen for "input"/"change" instead of reading .value directly.
  field.element.dispatchEvent(new Event("input", { bubbles: true }));
  field.element.dispatchEvent(new Event("change", { bubbles: true }));
}

async function run(): Promise<void> {
  const profile = await getProfile();
  const fields = detectFields();

  console.log(`[forms_filler] detected ${fields.length} field(s):`);
  for (const field of fields) {
    const key = matchProfileKey(field.label);
    console.log(`  label="${field.label}" -> ${key ?? "(no match)"}`);
    if (key) fillField(field, profile[key]);
  }
}

run();
