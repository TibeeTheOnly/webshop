import { Injectable } from '@nestjs/common';
import { promises as fs } from 'fs';
import { existsSync } from 'fs';
import { join } from 'path';

@Injectable()
export class AppService {
  getHello(): string {
    return 'Hello World!';
  }

  // Simple order DTO type used by controller and service
  async saveOrder(order: OrderDto): Promise<void> {
    const filePath = join(process.cwd(), 'data', 'orders.csv');

    // Ensure CSV header exists; create file with header if it doesn't
    const header = 'timestamp,name,country,city,zip,email,product,quantity\r\n';
    if (!existsSync(filePath)) {
      await fs.mkdir(join(process.cwd(), 'data'), { recursive: true });
      await fs.writeFile(filePath, header, 'utf8');
    }

    const timestamp = new Date().toISOString();
    const row = [
      timestamp,
      order.name,
      order.country,
      order.city,
      order.zip,
      order.email,
      order.product,
      String(order.quantity),
    ]
      .map(csvEscape)
      .join(',') + '\r\n';

    await fs.appendFile(filePath, row, 'utf8');
  }

  // Validate order fields using regex-based checks; returns a map of field -> error message
  validateOrder(input: Partial<OrderDto>): Record<string, string> {
    const errors: Record<string, string> = {};

    const trim = (v: any) => (v ?? '').toString().trim();

    const name = trim(input.name);
    const country = trim(input.country);
    const city = trim(input.city);
    const zip = trim(input.zip);
    const email = trim(input.email);
    const product = trim(input.product);
    const quantityRaw = input.quantity;

    // Basic locale-friendly patterns (allow accented letters, spaces, common punctuation)
    const reName = /^[A-Za-zÀ-ÖØ-öø-ÿÁÉÍÓÖŐÚÜŰáéíóöőúüű' -]{2,60}$/;
    const rePlace = /^[A-Za-zÀ-ÖØ-öø-ÿÁÉÍÓÖŐÚÜŰáéíóöőúüű .'-]{2,60}$/;
    const reZipHu = /^\d{4}$/; // HU style: 4 digits
    const reEmail = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

    if (!name) errors.name = 'Név kötelező.';
    else if (!reName.test(name)) errors.name = 'Adj meg érvényes nevet (2-60 karakter, betűk, szóköz, - és \' karakterek).';

    if (!country) errors.country = 'Ország kötelező.';
    else if (!rePlace.test(country)) errors.country = 'Érvényes országnevet adj meg.';

    if (!city) errors.city = 'Város kötelező.';
    else if (!rePlace.test(city)) errors.city = 'Érvényes városnevet adj meg.';

    if (!zip) errors.zip = 'Irányítószám kötelező.';
    else if (!reZipHu.test(zip)) errors.zip = 'Irányítószám 4 számjegy legyen.';

    if (!email) errors.email = 'Email kötelező.';
    else if (!reEmail.test(email)) errors.email = 'Adj meg érvényes email címet.';

    const allowedProducts = new Set(['Laptop', 'Keyboard', 'Monitor']);
    if (!product) errors.product = 'Termék kiválasztása kötelező.';
    else if (!allowedProducts.has(product)) errors.product = 'Ismeretlen termék.';

    const qNum = typeof quantityRaw === 'string' ? Number(quantityRaw) : Number(quantityRaw ?? NaN);
    if (!quantityRaw && quantityRaw !== 0) errors.quantity = 'Mennyiség kötelező.';
    else if (!Number.isFinite(qNum) || qNum < 1 || !Number.isInteger(qNum)) errors.quantity = 'Mennyiség 1 vagy annál nagyobb egész szám legyen.';

    return errors;
  }
}

// Types and small helpers colocated for simplicity
export type OrderDto = {
  name: string;
  country: string;
  city: string;
  zip: string;
  email: string;
  product: string;
  quantity: number | string;
};

function csvEscape(value: string): string {
  const s = String(value ?? '');
  // Escape quotes by doubling them and wrap in quotes if needed
  if (/[",\n\r]/.test(s)) {
    return '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}
