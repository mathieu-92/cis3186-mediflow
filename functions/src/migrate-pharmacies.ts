import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {applicationDefault, initializeApp} from "firebase-admin/app";
import {
  type DocumentReference,
  GeoPoint,
  getFirestore,
} from "firebase-admin/firestore";

type PharmacySeed = {
  id: string;
  name: string;
  aliases: string[];
  town: string;
  locality: string;
  latitude: number;
  longitude: number;
};

type PharmacyFields = {
  name: string;
  locality: string;
  location: GeoPoint;
};

type MigrationAction = {
  kind: "update" | "create";
  reference: DocumentReference;
  fields: PharmacyFields;
  reason: string;
};

const DATA_SOURCE =
  "OpenStreetMap contributors (ODbL 1.0): https://www.openstreetmap.org/copyright";

const pharmacies: PharmacySeed[] = [
  {
    id: "browns-pharmacy-msida",
    name: "Brown's Pharmacy Msida",
    aliases: ["Brown's Pharmacy Msida", "Brown's Pharmacy"],
    town: "Msida",
    locality: "Ix-Xatt ta' Xbiex, Msida MSD 1513",
    latitude: 35.8968231,
    longitude: 14.4917981,
  },
  {
    id: "regal-pharmacy-msida",
    name: "Regal Pharmacy",
    aliases: ["Regal Pharmacy"],
    town: "Msida",
    locality: "Triq Antonio Bosio, Msida MSD 1512",
    latitude: 35.8979059,
    longitude: 14.4904889,
  },
  {
    id: "tonys-pharmacy-gzira",
    name: "Tony's Pharmacy",
    aliases: ["Tony's Pharmacy"],
    town: "Gżira",
    locality: "Triq Sir Patrick Stuart, Gżira GZR 1071",
    latitude: 35.9057815,
    longitude: 14.4961161,
  },
  {
    id: "dargens-pharmacy-gzira",
    name: "D'Argens Pharmacy",
    aliases: ["D'Argens Pharmacy"],
    town: "Gżira",
    locality: "Triq d'Argens, Gżira GZR 1362",
    latitude: 35.9064823,
    longitude: 14.4935873,
  },
  {
    id: "browns-pharmacy-birkirkara",
    name: "Brown's Pharmacy",
    aliases: ["Brown's Pharmacy"],
    town: "Birkirkara",
    locality: "32 Triq Fleur-de-Lys, Birkirkara BKR 9061",
    latitude: 35.8955967,
    longitude: 14.4651968,
  },
];

const normalize = (value: unknown) => {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
};

const pharmacyFields = (pharmacy: PharmacySeed): PharmacyFields => {
  return {
    name: pharmacy.name,
    locality: pharmacy.locality,
    location: new GeoPoint(pharmacy.latitude, pharmacy.longitude),
  };
};

const main = async () => {
  const firebaseConfig = JSON.parse(
    readFileSync(resolve(__dirname, "../../.firebaserc"), "utf8")
  ) as { projects?: { default?: string } };
  const projectId =
    process.env.GCLOUD_PROJECT ||
    process.env.GOOGLE_CLOUD_PROJECT ||
    firebaseConfig.projects?.default;

  if (!projectId) {
    throw new Error("No Firebase project is configured.");
  }

  initializeApp({credential: applicationDefault(), projectId});
  const pharmacyCollection = getFirestore().collection("pharmacies");
  const snapshot = await pharmacyCollection.get();
  const existingDocs = snapshot.docs;
  const legacyDocs = existingDocs.filter(
    (document) => normalize(document.get("name")) === "testpharmacyvalletta"
  );

  if (legacyDocs.length > 1) {
    throw new Error(
      `Found ${legacyDocs.length} Test Pharmacy Valletta records; ` +
        "refusing to guess which ID to preserve."
    );
  }

  const matches = pharmacies.map((pharmacy) => {
    const aliases = pharmacy.aliases.map(normalize);
    const town = normalize(pharmacy.town);
    return existingDocs.filter((document) => {
      const name = normalize(document.get("name"));
      const locality = normalize(document.get("locality"));
      return aliases.includes(name) && locality.includes(town);
    });
  });

  matches.forEach((documents, index) => {
    if (documents.length > 1) {
      throw new Error(
        `Multiple documents match ${pharmacies[index].name} in ` +
          `${pharmacies[index].town}; refusing to change IDs.`
      );
    }
  });

  if (legacyDocs.length === 0) {
    if (matches.every((documents) => documents.length === 1)) {
      console.log("The selected pharmacy records are already present.");
      return;
    }
    throw new Error(
      "Test Pharmacy Valletta was not found and selected " +
        "records are incomplete; no documents were changed."
    );
  }

  const legacyDocument = legacyDocs[0];
  const firstMissingIndex = matches.findIndex(
    (documents) => documents.length === 0
  );
  if (firstMissingIndex < 0) {
    throw new Error(
      "All selected pharmacies already exist " +
        "alongside the test record; refusing to leave " +
        "a duplicate or discard an ID."
    );
  }

  const actions: MigrationAction[] = [];
  pharmacies.forEach((pharmacy, index) => {
    if (matches[index].length === 1) {
      actions.push({
        kind: "update",
        reference: matches[index][0].ref,
        fields: pharmacyFields(pharmacy),
        reason: "refresh existing pharmacy details",
      });
      return;
    }

    if (index === firstMissingIndex) {
      actions.push({
        kind: "update",
        reference: legacyDocument.ref,
        fields: pharmacyFields(pharmacy),
        reason: "reuse the existing test document ID",
      });
      return;
    }

    const reference = pharmacyCollection.doc(pharmacy.id);
    if (existingDocs.some((document) => document.id === pharmacy.id)) {
      throw new Error(
        `The proposed new document ID ${pharmacy.id} is already in use; ` +
          "no documents were changed."
      );
    }
    actions.push({
      kind: "create",
      reference,
      fields: pharmacyFields(pharmacy),
      reason: "create a stable ID for this new pharmacy",
    });
  });

  console.log(`Project: ${projectId}`);
  console.log(`Data source: ${DATA_SOURCE}`);
  actions.forEach(({kind, reference, fields, reason}) => {
    console.log(
      `${kind.toUpperCase()} ${reference.id}: ${fields.name} — ` +
        `${fields.locality} (${reason})`
    );
  });

  if (!process.argv.includes("--apply")) {
    console.log(
      "Dry run only. Review the plan, then rerun with --apply " +
        "to write these changes."
    );
    return;
  }

  const batch = getFirestore().batch();
  actions.forEach(({kind, reference, fields}) => {
    if (kind === "update") {
      batch.update(reference, fields);
    } else {
      batch.create(reference, fields);
    }
  });
  await batch.commit();
  console.log(`Updated ${actions.length} pharmacy records.`);
};

main().catch((error: unknown) => {
  console.error("Pharmacy migration failed:", error);
  process.exitCode = 1;
});
