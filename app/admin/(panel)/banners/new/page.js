'use client';
import BannerForm from '@/components/admin/BannerForm';
export default function NewBanner({ searchParams }) { return <BannerForm placement={searchParams?.placement} />; }
