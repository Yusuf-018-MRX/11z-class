# Sinif Xatirələri | 11Z

11Z sinfinin rəqəmsal xatirə albomu — HTML, CSS, JavaScript və Supabase üzərində qurulmuş veb tətbiq.

## Xüsusiyyətlər

- **Giriş və Qonaq rejimi:** Şəxsi hesabla (istifadəçi adı + şifrə) və ya yalnız ictimai məzmunlara baxmaq üçün qonaq rejimi.
- **Ana səhifə:** Hero bölməsi, təsadüfi xatirə, sinif rəhbəri / nümayəndə / admin kartları, şagird siyahısı və axtarış, canlı statistika, tarixçə (timeline) və mükafatlar.
- **Şagirdlər & Profillər:** Axtarışlı üzvlər kataloqu, şəxsi profil redaktəsi (avatar, bio, ləqəb, ən yaxın dost, sevimli müəllim), istifadəçinin paylaşımları.
- **Xatirələr & Qalereya:** Şəkil/video filtrləri, bəyənmə (like), şərh (comment), öz paylaşımını redaktə/silmə və lightbox naviqasiyası (← / → düymələri və klaviatura oxları).
- **Temalar:** Xüsusi kolleksiyalar, naviqasiya dropdown-u, public/private görünürlük və paylaşımları temaya bağlama.
- **Gələcəyə Məktub (Time Capsule):** Özünə, bütün sinfə və ya konkret sinif yoldaşına kilidli məktub yazma (açılış vaxtınadək məzmun gizli qalır).
- **Yeni il & Məzuniyyət:** Dinamik geri sayım taymerləri, qar effekti və bayram animasiyaları.
- **Admin Paneli:** Şagirdlər, müəllimlər, temalar, tarixçə (timeline), mükafatlar, paylaşımlar, şərhlər, məktublar və sayt ayarlarının idarəsi.
- **AZ / EN dil dəstəyi:** Header-dəki `AZ | EN` düyməsi ilə əsas interfeysin iki dildə işləməsi.

## Layihə strukturu

```text
├── index.html              # Bütün səhifələr və modallar
├── style.css               # Responsive dizayn və animasiyalar
├── script.js               # Bütün tətbiq məntiqi və Supabase inteqrasiyası
├── supabase/
│   └── schema.sql          # Cədvəllər, view-lar, RPC, Storage və RLS policy-lər
└── assets/
    ├── icons/favicon.png
    ├── images/
    │   ├── default-avatar.png
    │   ├── class-background.jpg
    │   ├── christmas-background.jpg
    │   └── graduation-background.jpg
    └── videos/
```

## Quraşdırma (Supabase)

1. Supabase-də yeni layihə yaradın.
2. **SQL Editor**-də [supabase/schema.sql](supabase/schema.sql) faylının tam məzmununu `Run` edin.
3. **Authentication → Users** bölməsindən ilk admin hesabını email və şifrə ilə yaradın.
4. Admin istifadəçisini altdakı SQL-də `AUTH_EMAIL` yerinə öz emailiniz yazaraq tələb olunan profilə bağlayın:

```sql
insert into public.students (
    auth_id,
    username,
    email,
    full_name,
    role
)
select
    u.id,
    'admin',
    u.email,
    'Administrator',
    'admin'
from auth.users u
where u.email = 'AUTH_EMAIL'
on conflict (auth_id) do update
set role = 'admin';
```

5. Supabase **Project Settings → API** səhifəsindən `Project URL` və `Publishable key` dəyərlərini götürün.
6. [supabase-config.js](supabase-config.js) faylında bu dəyərləri yazın.
7. Terminaldan Edge Function-u deploy edin:

```bash
npx supabase login
npx supabase link --project-ref PROJECT_REF
npx supabase functions deploy create-student
npx supabase secrets set SUPABASE_URL=https://PROJECT_REF.supabase.co
npx supabase secrets set SUPABASE_ANON_KEY=PUBLISHABLE_KEY
npx supabase secrets set SUPABASE_SERVICE_ROLE_KEY=SERVICE_ROLE_KEY
```

8. `index.html` faylını statik host-da və ya lokal serverdə açın.

> **Qeyd:** Yeni şagirdin email + şifrə ilə giriş hesabı yaratmaq üçün `supabase/functions/create-student` Edge Function-ı deploy edin:
>
> ```bash
> supabase functions deploy create-student
> ```
>
> Deploydan sonra admin panelində eyni anda email, şifrə və tələb olunan profil məlumatlarını doldurun. Function admin sessiyasını yoxlayır və `auth_id` sahəsini təhlükəsiz şəkildə bağlayır.
