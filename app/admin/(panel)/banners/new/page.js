'use client';
import { use } from 'react';
import BannerForm from '@/components/admin/BannerForm';
export default function NewBanner({ searchParams }) {
  const { placement } = use(searchParams);
  return <BannerForm placement={placement} />;
}
