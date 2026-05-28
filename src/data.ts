import { Category, Supplier } from "./types";

export const CATEGORIES: Category[] = [
  {
    id: "classicos",
    name: "Clássicos dos Anos 20-50",
    iconName: "Award",
    description: "Joias históricas restauradas como Ford Model A 1929, Rolls-Royce e Chrysler Windsor."
  },
  {
    id: "conversivel",
    name: "Conversíveis Românticos",
    iconName: "Sun",
    description: "Sinta o vento nos cabelos com Mustang 1966, Bel Air e Karmann Ghia."
  },
  {
    id: "limousine",
    name: "Limousines de Gala",
    iconName: "Crown",
    description: "Presença triunfal e sofisticação luxuosa com Limousines de alto padrão."
  },
  {
    id: "kombis",
    name: "Kombis Vintage e Retrô",
    iconName: "Camera",
    description: "O charme das Kombis Corujinha vintage, perfeito para fotos e piqueniques."
  },
  {
    id: "muscle",
    name: "Esportivos & Muscle Cars V8",
    iconName: "Zap",
    description: "Dodge Charger, Chevrolet Impala ou Ford Maverick com o ronco característico do motor V8."
  },
  {
    id: "luxo",
    name: "Sedans Modernos & Luxo",
    iconName: "Shield",
    description: "Estilo contemporâneo requintado com Jaguar, Mercedes-Benz e BMW executivos."
  }
];

export const INITIAL_SUPPLIERS: Supplier[] = [];
