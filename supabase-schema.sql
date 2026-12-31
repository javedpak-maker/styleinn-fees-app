-- ============================================================================
-- Style Inn — Multi-Tenant School & Academy Fee Management System
-- Supabase PostgreSQL Schema + Strict Row Level Security (RLS)
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. SCHOOLS (Tenants)
-- ----------------------------------------------------------------------------
create table if not exists public.schools (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  principal_name text not null,
  phone text not null,
  address text not null default '',
  city text not null default '',
  logo_url text default '',
  bank_payment_note text not null default 'Pay via Cash at Reception, JazzCash/EasyPaisa, or Bank Transfer. Share receipt screenshot on Academy WhatsApp.',
  owner_pin text not null default '1234',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_schools_owner_user_id on public.schools(owner_user_id);

-- ----------------------------------------------------------------------------
-- 2. CLASSES / BATCHES
-- ----------------------------------------------------------------------------
create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  name text not null,
  default_monthly_fee numeric(12, 2) not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_classes_school_id on public.classes(school_id);

-- ----------------------------------------------------------------------------
-- 3. STUDENTS
-- ----------------------------------------------------------------------------
create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  class_id uuid references public.classes(id) on delete set null,
  roll_number text not null,
  student_name text not null,
  father_name text not null,
  parent_whatsapp text not null,
  monthly_fee numeric(12, 2) not null default 0,
  discount_pkr numeric(12, 2) not null default 0,
  admission_date date not null default current_date,
  status text not null default 'active' check (status in ('active', 'left')),
  created_at timestamptz not null default now(),
  unique (school_id, roll_number)
);

create index if not exists idx_students_school_id on public.students(school_id);
create index if not exists idx_students_class_id on public.students(class_id);

-- ----------------------------------------------------------------------------
-- 4. FEE VOUCHERS
-- ----------------------------------------------------------------------------
create table if not exists public.fee_vouchers (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  voucher_number text not null,
  billing_month text not null,
  due_date date not null,
  tuition_fee numeric(12, 2) not null default 0,
  extra_charges numeric(12, 2) not null default 0,
  discount numeric(12, 2) not null default 0,
  previous_arrears numeric(12, 2) not null default 0,
  total_payable numeric(12, 2) not null default 0,
  paid_amount numeric(12, 2) not null default 0,
  payment_method text not null default 'Unpaid' check (payment_method in ('Cash', 'Bank Transfer', 'JazzCash', 'EasyPaisa', 'Unpaid')),
  paid_date date,
  status text not null default 'unpaid' check (status in ('paid', 'partial', 'unpaid')),
  created_at timestamptz not null default now(),
  unique (school_id, student_id, billing_month)
);

create index if not exists idx_fee_vouchers_school_id on public.fee_vouchers(school_id);
create index if not exists idx_fee_vouchers_student_id on public.fee_vouchers(student_id);
create index if not exists idx_fee_vouchers_billing_month on public.fee_vouchers(school_id, billing_month);

-- ----------------------------------------------------------------------------
-- HELPER FUNCTION: Check if current authenticated user is Super Admin
-- Replace 'admin@styleinn.co.uk' with your production VITE_SUPER_ADMIN_EMAIL
-- ----------------------------------------------------------------------------
create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
as $$
  select lower(coalesce(auth.jwt() ->> 'email', '')) = lower('admin@styleinn.co.uk');
$$;

-- Helper function: Get current user's active school IDs
create or replace function public.my_school_ids()
returns setof uuid
language sql
stable
security definer
as $$
  select id from public.schools where owner_user_id = auth.uid();
$$;

-- ----------------------------------------------------------------------------
-- ENABLE STRICT ROW LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------
alter table public.schools enable row level security;
alter table public.classes enable row level security;
alter table public.students enable row level security;
alter table public.fee_vouchers enable row level security;

-- SCHOOLS POLICIES
drop policy if exists "schools_select_own_or_admin" on public.schools;
create policy "schools_select_own_or_admin"
  on public.schools for select
  using (owner_user_id = auth.uid() or public.is_super_admin());

drop policy if exists "schools_insert_admin_or_self" on public.schools;
create policy "schools_insert_admin_or_self"
  on public.schools for insert
  with check (public.is_super_admin() or owner_user_id = auth.uid());

drop policy if exists "schools_update_own_or_admin" on public.schools;
create policy "schools_update_own_or_admin"
  on public.schools for update
  using (owner_user_id = auth.uid() or public.is_super_admin())
  with check (owner_user_id = auth.uid() or public.is_super_admin());

drop policy if exists "schools_delete_admin" on public.schools;
create policy "schools_delete_admin"
  on public.schools for delete
  using (public.is_super_admin());

-- CLASSES POLICIES
drop policy if exists "classes_tenant_isolation" on public.classes;
create policy "classes_tenant_isolation"
  on public.classes for all
  using (school_id in (select public.my_school_ids()) or public.is_super_admin())
  with check (school_id in (select public.my_school_ids()) or public.is_super_admin());

-- STUDENTS POLICIES
drop policy if exists "students_tenant_isolation" on public.students;
create policy "students_tenant_isolation"
  on public.students for all
  using (school_id in (select public.my_school_ids()) or public.is_super_admin())
  with check (school_id in (select public.my_school_ids()) or public.is_super_admin());

-- FEE VOUCHERS POLICIES
drop policy if exists "fee_vouchers_tenant_isolation" on public.fee_vouchers;
create policy "fee_vouchers_tenant_isolation"
  on public.fee_vouchers for all
  using (school_id in (select public.my_school_ids()) or public.is_super_admin())
  with check (school_id in (select public.my_school_ids()) or public.is_super_admin());
