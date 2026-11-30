import { Routes, Route } from "react-router-dom";
import { Products } from "./Products";
import { ChosenProduct } from "./ChosenProduct";

interface ProductsPageProps {
  onAdd?: (item: any, quantity?: number, size?: number, color?: string) => void;
}

export function ProductsPage({ onAdd }: ProductsPageProps) {
  return (
    <Routes>
      <Route path="/" element={<Products onAdd={onAdd} />} />
      <Route path="/:productId" element={<ChosenProduct onAdd={onAdd} />} />
    </Routes>
  );
}
