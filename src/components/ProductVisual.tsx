import { useState } from 'react';
import { Coffee, Layers, ShoppingBag, Smartphone, Sun } from 'lucide-react';
import type { Product } from '../types/mercado';

interface Props {
  product: Pick<Product, 'title' | 'imageUrl' | 'categoryId' | 'accentHue' | 'sku' | 'type'>;
  className?: string;
}

export function ProductVisual({ product, className = 'aspect-[4/3]' }: Props) {
  const [failed, setFailed] = useState(false);

  if (product.imageUrl && !failed) {
    return (
      <div className={`relative w-full overflow-hidden bg-slate-100 ${className}`}>
        <img
          src={product.imageUrl}
          alt={product.title}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  const Icon =
    product.categoryId === 'c-solar'
      ? Sun
      : product.categoryId === 'c-tech'
        ? Smartphone
        : product.categoryId === 'c-food'
          ? Coffee
          : product.categoryId === 'c-fashion'
            ? ShoppingBag
            : Layers;

  return (
    <div
      className={`relative flex w-full flex-col justify-between overflow-hidden bg-slate-100 p-5 text-slate-800 ${className}`}
    >
      <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 tabular-nums">
        <span>{product.sku}</span>
        <span>{product.type === 'digital' ? 'Digital' : product.type === 'service' ? 'Servicio' : 'Físico'}</span>
      </div>
      <div className="flex items-center justify-center py-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white border border-slate-200 text-slate-700">
          <Icon className="h-5 w-5" strokeWidth={1.75} />
        </div>
      </div>
      <div className="h-px w-full bg-slate-200" />
    </div>
  );
}
