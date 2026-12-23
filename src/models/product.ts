/**
 * Producto tal como lo guarda lambda-products-v1 en
 * ctv-tbl-products-write-<env>. Este repo solo lo lee (validar productos,
 * listar los de una colección y armar las fotos de portada).
 */

export interface ProductImage {
  id: string;
  s3Key: string;
  url: string;
  isPrimary: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface Product {
  tenantId: string;
  productId: string;
  categoryId: string;
  name: string;
  description: string | null;
  basePrice: number;
  isActive: boolean;
  images: ProductImage[];
  createdAt: string;
  deletedAt?: string;
}
