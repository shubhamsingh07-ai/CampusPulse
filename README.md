# 🎓 CampusPulse – College Management System

**A Smart Digital Campus Management Platform for College**

CampusPulse is a web-based college management system designed to simplify and digitize everyday academic and administrative activities. It provides a centralized platform for managing students, teachers, attendance, examinations, timetables, notices and other academic operations.

The platform provides dedicated dashboards for HOD/Admin, Teachers, Students and Parents, making college management more organized, accessible and efficient.

---

## ✨ Key Features

### 1. Role-Based Dashboard
- HOD / Administrator dashboard
- Teacher dashboard
- Student dashboard
- Parent dashboard
- Separate access according to user roles

### 2. Student Management
- Student registration
- Student information management
- Student profile management
- Account approval and management

### 3. Teacher Management
- Teacher registration
- Teacher information management
- Teacher account approval
- Teacher dashboard

### 4. Attendance Management
- Manage student attendance
- View attendance records
- Track attendance information

### 5. Academic Management
- Timetable management
- Examination and marks management
- Academic notices and announcements
- Leave management

### 6. Administrative Management
- User registration and approval
- Manage academic information
- Generate reports
- Data backup and export

### 7. Parent Dashboard
- Parent-specific dashboard
- Access to relevant student information

---

## 🛠️ Technology Stack

| Technology | Purpose |
|---|---|
| HTML5 | Website structure |
| CSS3 | Website styling |
| JavaScript | Frontend functionality |
| Node.js | Backend server |
| SQLite | Database management |
| Git | Version control |
| GitHub | Source code hosting |

The application uses Node.js native HTTP server functionality and SQLite through Node.js's built-in `node:sqlite` module.

---

## 📂 Project Structure

```text
CampusPulse/
│
├── index.html
├── server.js
├── db.js
├── package.json
├── package-lock.json
│
├── css/
│   └── styles.css
│
├── js/
│   ├── app.js
│   ├── data.js
│   ├── store.js
│   ├── charts.js
│   ├── icons.js
│   └── views-*.js
│
├── .gitignore
└── README.md
```

*Note: `views-*.js` represents the individual view files included in the project.*

---

## ⚙️ System Requirements

Before running CampusPulse, install:

- Node.js (version 24 or a compatible version supporting `node:sqlite`)
- npm
- Visual Studio Code (recommended)
- Git
- Modern web browser (Chrome, Edge or Firefox)

---

## 🚀 Installation and Setup

### Step 1: Clone the Repository

```bash
git clone https://github.com/shubhamsingh07-ai/CampusPulse.git
```

### Step 2: Open the Project

```bash
cd CampusPulse
```

### Step 3: Install Dependencies

```bash
npm install
```

### Step 4: Start the Application

```bash
npm start
```

### Step 5: Open the Website

Open your browser and visit:

```text
http://127.0.0.1:4173
```

CampusPulse should now be running locally.

---

## 🗄️ Database

CampusPulse uses SQLite for storing application data.

- Database management through SQLite.
- Data persistence between application sessions.
- Database initialization handled by the application.
- No separate PostgreSQL or MySQL server is required.

---

## 🔐 User Roles

| Role | Access |
|---|---|
| HOD / Admin | Administrative and academic management |
| Teacher | Teacher dashboard and academic activities |
| Student | Student dashboard and academic information |
| Parent | Parent dashboard and relevant student information |

---

## 🔮 Future Enhancements

The following improvements can be considered for future versions:

- Online fee management
- SMS and email notifications
- Mobile application
- Advanced academic analytics
- Online assignment submission
- Improved reporting system
- Cloud deployment

---

## 👨‍💻 Developer

**Developed by: Shubham Narendrabahadur Singh**

This project has been developed as a digital campus management solution for PVG College of Science and Commerce.

---

## 📜 Copyright

Copyright © 2026 Shubham Narendrabahadur Singh.

All rights reserved.

CampusPulse is an independently developed academic management project. Unauthorized reproduction, redistribution or commercial use of this project's source code without permission from the developer is prohibited.

---

<p align="center">
  **CampusPulse – Making Campus Management Smarter, Simpler and More Efficient.**
</p>
