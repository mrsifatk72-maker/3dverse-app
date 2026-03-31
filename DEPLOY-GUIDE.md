# 🚀 3Dverse — Deploy Your App (Zero Coding Knowledge Guide)

> This guide will take you from ZERO to having your 3Dverse app live on the internet.
> Total time: ~15 minutes. Cost: FREE.

---

## 📋 WHAT YOU'LL DO (Overview)

1. Install 1 program on your computer (Node.js)
2. Download your project files
3. Create a free account on Vercel (hosting)
4. Push a few buttons
5. Your app is LIVE at `3dverse.vercel.app` ✅

---

## STEP 1: Install Node.js (One Time Only)

Node.js is a program that runs JavaScript. You need it to build the app.

### On Windows:
1. Open your browser
2. Go to: https://nodejs.org
3. Click the big green button that says **"LTS"** (Long Term Support)
4. A file will download (like `node-v22.x.x.msi`)
5. Double-click the file → Click "Next" → "Next" → "Install" → "Finish"
6. **Restart your computer**

### On Mac:
1. Go to: https://nodejs.org
2. Click the **"LTS"** button
3. Open the downloaded `.pkg` file
4. Follow the installer steps

### Verify it worked:
1. Open **Command Prompt** (Windows) or **Terminal** (Mac)
   - Windows: Press `Win + R`, type `cmd`, press Enter
   - Mac: Press `Cmd + Space`, type `Terminal`, press Enter
2. Type this and press Enter:
   ```
   node --version
   ```
3. You should see something like `v22.x.x` — that means it worked!

---

## STEP 2: Download & Set Up Your Project

### 2a. Create a folder
1. Go to your Desktop
2. Create a new folder called `3dverse-app`

### 2b. Copy the project files
Copy ALL the files from the downloaded project folder into `3dverse-app`.
Your folder should look like this:

```
3dverse-app/
├── index.html
├── package.json
├── vite.config.js
└── src/
    ├── main.jsx
    └── App.jsx
```

### 2c. Install the app's ingredients
1. Open Command Prompt / Terminal
2. Navigate to your folder:
   - Windows: Type `cd Desktop\3dverse-app` and press Enter
   - Mac: Type `cd ~/Desktop/3dverse-app` and press Enter
3. Type this command and press Enter:
   ```
   npm install
   ```
4. Wait 30-60 seconds. You'll see a progress bar. When it's done, you'll see
   something like "added 200 packages". A new `node_modules` folder appears.

### 2d. Test it on YOUR computer first!
1. In the same terminal, type:
   ```
   npm run dev
   ```
2. You'll see a message like:
   ```
   Local: http://localhost:5173/
   ```
3. Open your browser and go to `http://localhost:5173/`
4. 🎉 You should see your 3Dverse app running!
5. Try uploading an image to make sure everything works.
6. To stop the test, press `Ctrl + C` in the terminal.

---

## STEP 3: Put It On The Internet (Free with Vercel)

### 3a. Create a GitHub account (if you don't have one)
1. Go to https://github.com
2. Click **Sign Up**
3. Use your email, create a username and password
4. Verify your email

### 3b. Install Git (if not already installed)
1. Go to https://git-scm.com/downloads
2. Download for your OS and install (click Next through everything)

### 3c. Upload your code to GitHub
1. Go to https://github.com/new
2. Repository name: `3dverse-app`
3. Keep it **Public**
4. Click **Create repository**
5. Now in your terminal (make sure you're in the `3dverse-app` folder):

```
git init
git add .
git commit -m "3Dverse app"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/3dverse-app.git
git push -u origin main
```

Replace `YOUR_USERNAME` with your actual GitHub username.

If it asks for your GitHub password, you may need to create a "Personal Access Token":
- Go to GitHub → Settings → Developer Settings → Personal Access Tokens → Generate New Token
- Use that token as your password

### 3d. Deploy on Vercel (FREE!)
1. Go to https://vercel.com
2. Click **Sign Up** → **Continue with GitHub**
3. Authorize Vercel to access your GitHub
4. Click **"Add New..."** → **"Project"**
5. You'll see your `3dverse-app` repo — click **"Import"**
6. Vercel auto-detects Vite — just click **"Deploy"**
7. Wait 1-2 minutes...
8. 🎉🎉🎉 **YOUR APP IS LIVE!**

You'll get a URL like: `https://3dverse-app.vercel.app`

---

## STEP 4: Custom Domain (Optional — ৳800-1200/year)

If you want your app at `app.3dverse.com` or `3dverse.com`:

1. Buy a domain from Namecheap (https://namecheap.com) or GoDaddy
2. In Vercel Dashboard → Your Project → Settings → Domains
3. Type your domain name (e.g., `3dverse.com`)
4. Vercel gives you DNS records to add
5. Go to your domain registrar → DNS Settings → Add the records
6. Wait 10-30 minutes for it to propagate
7. Done! Your app now runs at your custom domain.

---

## 🔧 UPDATING YOUR APP LATER

Whenever you want to make changes:

1. Edit the files in your `3dverse-app` folder
2. Test locally: `npm run dev`
3. When happy, push to GitHub:
   ```
   git add .
   git commit -m "Updated the app"
   git push
   ```
4. Vercel **automatically** redeploys! Your live site updates in ~1 minute.

---

## ❓ TROUBLESHOOTING

### "npm is not recognized"
→ Node.js wasn't installed properly. Restart your computer and try again.

### "Permission denied" on Mac
→ Add `sudo` before commands: `sudo npm install`

### Terminal says "not a git repository"
→ Make sure you're in the right folder: `cd Desktop/3dverse-app`

### Vercel build fails
→ Make sure ALL 5 files are in your project (index.html, package.json,
   vite.config.js, src/main.jsx, src/App.jsx)

### App looks different on phone
→ The app is designed for desktop. Mobile support can be added later.

---

## 🎯 QUICK SUMMARY

| Step | What | Time |
|------|------|------|
| 1 | Install Node.js | 3 min |
| 2 | Set up project files | 3 min |
| 3 | Test locally | 2 min |
| 4 | Create GitHub account | 2 min |
| 5 | Push to GitHub | 2 min |
| 6 | Deploy on Vercel | 2 min |
| **Total** | **Your app is LIVE** | **~15 min** |

---

*Built for Dr. M R Sifat — 3Dverse*
*Need help? Come back to Claude anytime.*
