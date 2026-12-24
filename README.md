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

1. [Supabase](https://supabase.com/) layihənizdə **SQL Editor**-u açın.
2. [supabase/schema.sql](supabase/schema.sql) faylının məzmununu yapışdırıb **Run** edin.
3. **Authentication → Users** bölməsindən ilk admin hesabını (email + şifrə) yaradın.
4. `students` cədvəlində həmin istifadəçi üçün sətir əlavə edin və `auth_id` sahəsinə yaratdığınız Auth istifadəçisinin UUID-sini, `role` sahəsinə isə `admin` yazın.
5. `script.js` faylının yuxarısındakı `SUPABASE_URL` və `SUPABASE_ANON_KEY` dəyərlərinin öz layihənizə uyğun olduğunu yoxlayın.
6. `index.html` faylını istənilən statik host-da (Vercel, Netlify, GitHub Pages) və ya lokal serverdə açın.

> **Qeyd:** Yeni şagirdin email + şifrə ilə giriş hesabı yaratmaq üçün `supabase/functions/create-student` Edge Function-ı deploy edin:
>
> ```bash
> supabase functions deploy create-student
> ```
>
> Deploydan sonra admin panelində eyni anda email, şifrə və tələb olunan profil məlumatlarını doldurun. Function admin sessiyasını yoxlayır və `auth_id` sahəsini təhlükəsiz şəkildə bağlayır.
