# Rentra - Project Overview (FYP/Viva Guide)

Yeh document Rentra ko samajhne aur evaluation mein explain karne ke liye hai. Is mein implemented code aur demo/wireframe ke darmiyan farq bhi diya gaya hai. Kisi feature ko live ya AI-powered kehne se pehle uski current configuration verify karein.

## 1. Rentra kya hai?

Rentra Pakistan-focused rental marketplace ka academic prototype hai. Is ka maqsad sirf properties list karna nahi, balkeh rental process ke kai marahil ko ek platform mein organize karna hai:

- Tenant available properties search aur view kar sakta hai.
- Landlord property/listing manage kar sakta hai.
- Tenant viewing ya rental request bhej sakta hai.
- Landlord requests ka jawab de sakta hai.
- App agreements, messages, maintenance, reviews aur admin moderation ke workflows support karti hai.

Yeh prototype hai; ise production-scale marketplace, legal service, automatic identity verification, ya live money-transfer service keh kar present na karein.

## 2. Overall system kaise chalta hai?

```text
Tenant / Landlord / Admin
          |
          v
Web app (React)       Mobile app (Expo / React Native)
          \             /
           \ JSON + JWT/
            v         v
          NestJS REST API (/api)
                   |
            Prisma ORM / Client
                   |
             PostgreSQL database
```

1. User web ya mobile app mein action karta hai.
2. Client JSON request NestJS API ko bhejta hai. Protected requests mein JWT access token hota hai.
3. DTO validation request data check/transform karti hai; JWT/role guards access control mein madad dete hain.
4. Controller request ko feature service tak pohanchata hai.
5. Service business rules aur ownership/state checks karke Prisma ke zariye PostgreSQL se data leti ya save karti hai.
6. API JSON response bhejti hai aur client usay screen par dikhata hai.

API ka base route `/api` hai. Backend chalne par Swagger docs aam tor par `/api/docs` par milti hain.

## 3. Main modules aur user workflows

- **Authentication aur profiles:** account, login, token refresh, email verification aur profile.
- **Properties/listings:** property details, listing publish/manage, search aur filters.
- **Tenant workflows:** favorites, saved searches, viewing requests, rental requests aur bookings.
- **Landlord workflows:** apni listings, availability, incoming requests aur booking management.
- **Tenancy tools:** agreements, amendments/termination workflows aur deposit-ledger records.
- **Communication/support:** messages, notifications, maintenance, support aur disputes.
- **Trust/moderation:** verification submissions, reviews/trust scores, reports aur admin review.
- **Recommendations/assistant:** listing matches, explainable reasons aur local helper tools.

Ek account tenant aur landlord dono capabilities rakh sakta hai. Admin access alag privileged role hai. Sirf UI mein button dikhna authorization ka saboot nahi; backend permission checks asal security boundary hain.

## 4. Overall technology stack

| Hissa | Technology | Kaam |
|---|---|---|
| Web client | React 19, Vite, TypeScript | Browser interface |
| Web routing/state/data | React Router, Zustand, TanStack Query, Axios | Navigation, local state aur API requests |
| Web styling/maps | Tailwind CSS, Leaflet | UI styling aur maps |
| Mobile client | Expo, React Native, TypeScript | Android/iOS companion app; web ke tamam features ki parity nahi |
| Mobile navigation/storage | React Navigation, Zustand, TanStack Query, Secure Store | Screens, state, API data aur secure token storage |
| Backend | NestJS 10, TypeScript, REST, Passport/JWT, Swagger | API, business logic, authentication aur API documentation |
| Database | PostgreSQL, Prisma 5 | Relational data storage, schema aur typed database access |
| Optional ML service | Python, FastAPI, scikit-learn | Feedback par trained recommendation ranking, agar configured aur trained ho |
| Separate ML demo | Python, FastAPI, scikit-learn, pandas, joblib | Synthetic data par rent-estimation experiment; core rent guidance mein use nahi |
| Monorepo | pnpm 9, Turborepo | Workspace packages aur development/build tasks |

## 5. AI aur “smart” features - asal mein kya hota hai?

Rentra ke AI features ko ek hi cheez na samjhein. **Active local assistant ChatGPT/Gemini/Claude jaisa generative LLM nahi hai.** Backend ke tools rules, templates aur Rentra ke apne data par kaam karte hain.

### Local assistant tools

- **Search helper:** user ke likhe huay shehar, budget, bedrooms ya property type jaise wazeh alfaaz se filters banata hai. Yeh free-form LLM reasoning nahi.
- **Listing copy:** landlord ke diye huay facts ko template mein arrange karke draft banata hai. Khud se property ke naye facts verify ya invent nahi karta.
- **Listing scan/admin checklist:** rent, description ki lambai, title/address consistency, photo count aur repeated photo URLs jaise metadata checks karta hai. Photo pixels nahi dekhta aur fraud prove nahi karta.
- **Maintenance triage:** keywords ki bunyaad par category/urgency suggest karta hai. Yeh safety diagnosis nahi; insani review zaroori hai.
- **Agreement explainer/reply draft:** agreement fields ko seedha summarize karta ya fixed reply template suggest karta hai. Legal advice nahi deta aur message apne aap send nahi karta.
- **Review overview:** ratings/tags ka aggregate dikhata hai; review text se generative summary nahi banata.

Web UI bhi in tools ko local rules/templates ke taur par describe karti hai; koi external AI provider in assistant requests ko receive nahi karta.

### Rent guidance

Active rent guidance currently available/published Rentra listings ko compare karti hai. Property type match rakha jata hai; kam az kam 3 comparable listings hon to minimum, median aur maximum rent dikhaya ja sakta hai. Yeh:

- Rentra ke apne listing sample tak mehdood hai.
- Asking rents compare karti hai, completed rental transactions nahi.
- Independent appraisal ya poori city ke market rate ki guarantee nahi.

### Optional recommendation ML

Default recommendations NestJS ke explainable rule-based ranker se aati hain. Alag Python FastAPI service mein `StandardScaler + LogisticRegression` model ka code hai. Yeh historical feedback se candidates ko re-rank kar sakta hai, magar sirf jab:

1. Backend ko AI service URL aur internal token configure kiye gaye hon.
2. Kafi labelled user feedback/data jama ho.
3. Training aur time-based evaluation successful hon aur model artifact available ho.

Minimum training safeguards mein 100 labelled examples, 10 users, kam az kam 25 positive/25 negative examples aur 10 recommendation batches shamil hain. Agar model configured/active na ho to rule-based ranking fallback hai. Sirf source code ya saved file dekh kar yeh claim nahi karna ke live app ML model chala rahi hai; runtime status check karna chahiye.

### Separate synthetic rent ML demo

`apps/ml-service` ka Gradient Boosting regressor synthetic Lahore placeholder data par train kiya ja sakta hai. Yeh experimental demo hai, active Rentra rent guidance se alag hai. Isay real-market accuracy ya production valuation ke saboot ke taur par present na karein.

### Wireframe aur implemented behavior ka farq

`wireframe/rentra-wireframe.html` presentation mockup hai. Is ke fake detector par dikhaye gaye “87% fraud” jaisay numbers aur photo-authenticity indicators ko real backend output na kahein. Implemented scan metadata checks deta hai, image understanding ya fraud probability nahi.

## 6. Database aur data flow

Prisma schema mein accounts, properties/listings, rental requests/bookings, agreements, messages, reviews, verification aur dusre workflows ke relational models hain. Prisma app code ko typed database operations deta hai; PostgreSQL data persist karta hai. Exact model count ki zaroorat ho to current schema se verify karein, kyun ke docs ke counts purane ho sakte hain.

## 7. Security, privacy aur important limitations

- Protected API actions JWT identity aur role/ownership checks use karti hain.
- Request DTO validation invalid input rokne mein madad karti hai.
- Secrets `.env` mein rakhein; `.env` ko commit/share na karein.
- Assistant results suggestions hain; human review zaroori hai.
- Listing scan image content analyze nahi karta aur official verification ka substitute nahi.
- Payment records/provider interfaces hona live payment processing ka saboot nahi; provider integration/status ko alag verify karein.
- Mobile app partial companion hai, web app ki feature parity claim na karein.
- Prototype ke local tests/builds production readiness ya production behavior prove nahi karte.

## 8. Evaluation demo ka suggested order

1. Project ko ek jumlay mein introduce karein: “Rentra rental discovery ko selected tenant-landlord lifecycle workflows ke saath organize karta hai.”
2. Public listings browse/search karke listing details kholein.
3. Tenant account se favorite, viewing ya rental request ka flow dikhayein.
4. Landlord view mein request/availability ya agreement workflow samjhayein.
5. Assistant ka search helper chala kar batayein ke yeh rules-based parsing hai.
6. Listing scan chala kar metadata flags dikhayein; saaf kahein ke photos ke pixels analyze nahi hote.
7. Rent guidance dikhayein aur sample-size/market limitations batayein.
8. Recommendation reasons dikhayein; optional ML ko active tabhi kahein jab runtime status confirm ho.
9. Admin moderation dikhayein aur human review ki zaroorat samjhayein.

## 9. Viva ke liye short jawab

### “Rentra kya problem solve karta hai?”

> Rentra property discovery ke baad ke selected rental workflows—jaise viewing/request coordination, agreements aur tenancy support—ko ek platform mein organize karne ka prototype hai.

### “Kaunsi AI use ki hai?”

> Active assistant deterministic local rules, templates aur Rentra database data use karta hai; yeh generative LLM nahi. Recommendations ka default explainable rule-based ranker hai. Optional Python service mein feedback-trained Logistic Regression ranker hai, jo sirf configured aur successfully trained hone par active hota hai.

### “Fake listing kaise pakarte ho?”

> Current local scan missing/short details, inconsistent metadata aur repeated/limited photo URLs jaise review flags deta hai. Yeh images ko visually analyze nahi karta aur fraud ka final decision admin karta hai.

### “Rent fair hai ya nahi kaise pata chalta hai?”

> Available published Rentra listings ka comparable sample liya jata hai. Kam az kam 3 matches chahiye; estimate sample ke median par based hai. Yeh Rentra asking-price sample hai, poori market ki valuation nahi.

### “Kya user ka data ChatGPT ko jata hai?”

> Active assistant ke documented flow mein external generative AI provider call nahi hota. Recommendation ML optional internal service hai; usay chalanay ke liye explicit configuration aur model training chahiye.

## 10. Repository mein kahan kya hai?

```text
apps/backend/       NestJS REST API aur business logic
apps/web/           React/Vite web application
apps/mobile/        Expo/React Native mobile application
apps/ml-service/    Synthetic-data rent-estimation demo
packages/database/  Prisma schema, migrations aur seed data
packages/ai-service/Optional recommendation model/local AI-service code
packages/shared/    Shared workspace code
docs/               Architecture, setup, database aur user documentation
wireframe/          UI/presentation mockups; har screen live feature nahi
```

## 11. Local development commands

Repository ke README aur environment setup ko follow karke pehle dependencies, `.env`, PostgreSQL aur Prisma setup karein. `.env.example` ko copy karte waqt apne local secrets configure karein; secrets kabhi viva slides ya public screenshots mein na dikhayein.

```powershell
# Backend
pnpm --filter @rentra/backend start:dev

# Web app
pnpm --filter web dev

# Mobile app (optional)
pnpm --filter mobile start

# Backend tests
pnpm --filter @rentra/backend test

# Optional synthetic rent ML demo only
pnpm ml:train
pnpm ml:dev
```

`pnpm ml:train` aur `pnpm ml:dev` optional rent-estimation demo ke liye hain; in se active local assistant ya Rentra listing-based rent guidance LLM/ML model nahi ban jati.

## 12. Source files aur aglay references

- [README.md](./README.md) - setup, features aur stack ka quick reference.
- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) - architecture aur service boundaries.
- [docs/SETUP_GUIDE.md](./docs/SETUP_GUIDE.md) - local setup instructions.
- [docs/API_DOCUMENTATION.md](./docs/API_DOCUMENTATION.md) - API reference.
- [apps/backend/src/modules/recommendations/ai.controller.ts](./apps/backend/src/modules/recommendations/ai.controller.ts) - assistant API routes.
- [apps/backend/src/modules/recommendations/ai.service.ts](./apps/backend/src/modules/recommendations/ai.service.ts) - local rules, listing scan aur rent guidance.
- [apps/backend/src/modules/recommendations/recommendations.service.ts](./apps/backend/src/modules/recommendations/recommendations.service.ts) - recommendation ranking/fallback.
- [packages/ai-service/app/recommendation_model.py](./packages/ai-service/app/recommendation_model.py) - optional Logistic Regression model.
- [apps/ml-service/train.py](./apps/ml-service/train.py) - separate synthetic rent model training.
