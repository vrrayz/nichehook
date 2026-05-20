<div align="center">
  
  # 🪝 NicheHook
  
  **Automated local business lead scraper, website crawler, DNS verifier, and instant CRM webhook dispatcher.**

  [![Laravel](https://img.shields.io/badge/Laravel-11.x-FF2D20?logo=laravel&logoColor=white)](https://laravel.com)
  [![React](https://img.shields.io/badge/React-18.x-61DAFB?logo=react&logoColor=black)](https://react.dev)
  [![Inertia](https://img.shields.io/badge/Inertia.js-2.x-9553E6?logo=inertia&logoColor=white)](https://inertiajs.com)
  [![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)](https://postgresql.org)
  [![Vite](https://img.shields.io/badge/Vite-6.x-646CFF?logo=vite&logoColor=white)](https://vitejs.dev)
  [![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

  <p align="center">
    <strong>NicheHook</strong> is a lightweight, zero-overhead micro-SaaS crafted for agencies, lead-generation professionals, and freelancers. It replaces hours of manual Google Maps scraping, web searching, copy-pasting, email verification, and list-uploading with a single responsive cockpit.
  </p>

  [Setup Guide](#-local-development-setup) • [Hostinger Shared Hosting Deployment](#-hostinger-shared-hosting-deployment)
  
</div>

---

## ⚡ Main Features

- 📍 **Local business Scraper**: Input a business niche and target location (e.g., *Plumbers in Austin, TX*). It scrapes listings (Name, Website, Phone, Physical Address) using the **Serper.dev Places API**, or falls back to a sandbox generator in **Demo Mode**.
- 🕷️ **Website Contact Crawler**: Background queue workers fetch target business homepages and key subpages, extracting email addresses and social media profiles (LinkedIn, Facebook, Instagram, Twitter/X) using optimized, blazing-fast regex pattern matching.
- 📧 **Free DNS MX record Verification**: Before pushing, discovered emails undergo instant DNS query checks (`checkdnsrr`) to verify whether the business domain possesses active mail server MX records.
- 🪝 **CRM Webhook Dispatcher**: Maps multiple active integrations (e.g., Instantly, Lemlist, Zapier) and pushes lead payloads instantly via HTTP POST, supporting custom headers (such as `Authorization` or `X-API-KEY` tokens).
- 🧪 **Live Connection Tester**: Test your webhook configurations directly in hPanel/dashboard—sends immediate mock lead details and returns real-time HTTP response codes, response time in ms, and body previews.
- 📊 **Leads Explorer Grid**: View, search, and filter leads by text or deliverability status. Force manual webhook pushes for individual leads, or export your filtered datasets instantly into **CSV or JSON** spreadsheets.
- 🎮 **Glassmorphic Console UI**: Sleek, high-fidelity dark-mode interface complete with rolling log terminals tracking your background queue workers, responsive aggregates, and a glowing **Recharts area timeline** charting lead collection velocities.

---

## 🏗️ The Queue Pipeline

NicheHook processes operations asynchronously to guarantee maximum performance and lightning-fast page loading:

```mermaid
graph TD
    A[Inertia Scraper Panel] -->|POST /searches| B(LeadSearchController)
    B -->|Save Search Record| C[(PostgreSQL Database)]
    B -->|Dispatch Job| D[ScrapeLeadsJob]
    
    D -->|Query Serper.dev / Demo Mode| E[ScraperService]
    E -->|Create Leads| C
    
    D -->|Dispatch Enrichment per Lead| F[EnrichLeadJob]
    F -->|Fetch Homepage HTML| G[Website Crawler]
    G -->|Regex Matches| H[Emails & Socials]
    F -->|checkdnsrr MX| I[Free DNS MX Verifier]
    
    F -->|Update Lead| C
    F -->|Dispatch Webhook| J[PushLeadWebhookJob]
    
    J -->|POST Payload + Headers| K[CRM Webhook endpoint]
```

---

## 💻 Local Development Setup

### Prerequisites
Make sure your development machine has the following tools:
*   PHP 8.2+
*   Composer
*   Node.js (v18 or v20+) & NPM
*   PostgreSQL

### 1. Clone & Install Dependencies
Clone the repository to your local drive and pull Composer and NPM modules:
```bash
git clone https://github.com/vrrayz/nichehook.git
cd nichehook

composer install
npm install --legacy-peer-deps
```

### 2. Configure Environment variables
Duplicate the example environment file:
```bash
cp .env.example .env
```
Open `.env` in your text editor and configure your PostgreSQL database credentials:
```env
DB_CONNECTION=pgsql
DB_HOST=127.0.0.1
DB_PORT=5432
DB_DATABASE=local_lead_delivery
DB_USERNAME=your_database_username
DB_PASSWORD=your_database_password

# OPTIONAL: Map your Serper.dev Key for real Google Maps scraping (otherwise Demo Sandbox runs)
SERPER_API_KEY=
```

### 3. Run Database Migrations & Seeds
Generate standard app keys, execute the PostgreSQL database schema migrations, and seed your login credentials:
```bash
php artisan key:generate
php artisan migrate --seed
```
*This populates the database and seeds your default login profile:*
*   **Email**: `test@example.com`
*   **Password**: `password`

### 4. Boot Up Servers
Open three separate terminal tabs in your workspace directory to start your development servers:

*   **Tab 1 (PHP Dev Server)**:
    ```bash
    php artisan serve
    ```
    *(Open [http://127.0.0.1:8000](http://127.0.0.1:8000) to log in!)*

*   **Tab 2 (Vite Compiler)**:
    ```bash
    npm run dev
    ```

*   **Tab 3 (Background Queue Worker)**:
    ```bash
    php artisan queue:work
    ```

---

## ☁️ Hostinger Shared Hosting Deployment

Because Hostinger shared hosting plans restrict running long-running daemons (`php artisan queue:work`) perpetually, NicheHook includes a **built-in scheduler workaround** configured to run workers inside timed bursts.

### Step 1: Upload Your Code Files
1.  Connect via **Hostinger File Manager** or FTP.
2.  Navigate to your root home directory (e.g. `/home/u123456789/` — one folder *above* `public_html`).
3.  Create a directory named `app` and upload all your code files there (including the locally compiled `public/build` directory).
4.  Delete the empty default `public_html` directory.
5.  Open your **hPanel SSH Terminal** (or use hPanel symlink commands) and create a link:
    ```bash
    ln -s /home/u123456789/app/public /home/u123456789/public_html
    ```
    *This securely maps domain traffic straight to your Laravel `/app/public` webroot, shielding your `.env` settings and database credentials.*

### Step 2: Configure hPanel PostgreSQL & .env
1.  Navigate to **hPanel > Databases > PostgreSQL Databases** and create a new database/user.
2.  Open `/home/u123456789/app/.env` and insert the credentials.
3.  Open **hPanel SSH Access** and execute migrations and seed users:
    ```bash
    cd /home/u123456789/app
    php artisan migrate --seed --force
    ```

### Step 3: Map the Cron Job
1.  Go to **hPanel > Advanced > Cron Jobs** and choose **Once per minute** (`* * * * *`).
2.  In the Command text box, paste the following:
    ```bash
    cd /home/u123456789/app && php artisan schedule:run >> /dev/null 2>&1
    ```
3.  Click **Save**.

*How it runs in production:* NicheHook's scheduler is triggered every minute. It automatically boots the queue worker (`queue:work --stop-when-empty`), processes all pending scrapes, runs website crawling, MX validations, and webhook pushes, and then gracefully exits to stay well within Hostinger's CPU thresholds.

---

## 📄 License

NicheHook is open-sourced software licensed under the [MIT license](LICENSE).
