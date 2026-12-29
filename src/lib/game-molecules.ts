// Recognizable single molecules (name + verified PubChem CID) for the guessing game.
export type GameMolecule = { name: string; cid: number };

export const GAME_MOLECULES: GameMolecule[] = [
  { name: "Paracetamol", cid: 1983 },
  { name: "Ibuprofen", cid: 3672 },
  { name: "Aspirin", cid: 2244 },
  { name: "Caffeine", cid: 2519 },
  { name: "Amoxicillin", cid: 33613 },
  { name: "Azithromycin", cid: 447043 },
  { name: "Metformin", cid: 4091 },
  { name: "Amlodipine", cid: 2162 },
  { name: "Cetirizine", cid: 2678 },
  { name: "Pantoprazole", cid: 4679 },
  { name: "Omeprazole", cid: 4594 },
  { name: "Atorvastatin", cid: 60823 },
  { name: "Diclofenac", cid: 3033 },
  { name: "Ciprofloxacin", cid: 2764 },
  { name: "Loratadine", cid: 3957 },
  { name: "Metronidazole", cid: 4173 },
  { name: "Salbutamol", cid: 2083 },
  { name: "Vitamin C", cid: 54670067 },
  { name: "Nimesulide", cid: 4495 },
  { name: "Montelukast", cid: 5281040 },
  { name: "Telmisartan", cid: 65999 },
  { name: "Levothyroxine", cid: 5819 },
];
