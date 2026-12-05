import express from "express";
import bodyParser from "body-parser";
import pg from "pg";
import bcrypt from "bcryptjs";
import passport from "passport";
import { Strategy } from "passport-local";
import GoogleStrategy from "passport-google-oauth2";
import session from "express-session";
import env from "dotenv";

const app = express();
const port = Number(process.env.PORT || 3000);
const saltRounds = 10;
env.config();

if (!process.env.SESSION_SECRET) {
  throw new Error("SESSION_SECRET must be configured");
}

const requestWindow = new Map();
const rateLimit = (limit = 10, windowMs = 60_000) => (req, res, next) => {
  const key = req.ip || "unknown";
  const now = Date.now();
  const current = requestWindow.get(key) || { count: 0, resetAt: now + windowMs };
  if (now > current.resetAt) {
    current.count = 0;
    current.resetAt = now + windowMs;
  }
  current.count += 1;
  requestWindow.set(key, current);
  if (current.count > limit) return res.status(429).send("Too many requests. Try again later.");
  next();
};

app.set("trust proxy", 1);
app.use(
  session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 1000 * 60 * 60 * 8,
    },
  })
);
app.use(bodyParser.urlencoded({ extended: true, limit: "10kb" }));
app.use(express.static("public"));

app.use(passport.initialize());
app.use(passport.session());

const db = new pg.Client({
  user: process.env.PG_USER,
  host: process.env.PG_HOST,
  database: process.env.PG_DATABASE,
  password: process.env.PG_PASSWORD,
  port: process.env.PG_PORT,
});
db.connect().catch((error) => console.error("Database connection failed:", error.message));

app.get("/", (req, res) => {
  res.render("home.ejs");
});

app.get("/login", (req, res) => {
  res.render("login.ejs");
});

app.get("/register", (req, res) => {
  res.render("register.ejs");
});

app.get("/logout", (req, res, next) => {
  req.logout(function (err) {
    if (err) {
      return next(err);
    }
    res.redirect("/");
  });
});

app.get("/secrets", async(req, res) => {
  if (req.isAuthenticated()) {
    try {
      const result = await db.query("select secret from users where email = $1",[req.user.email]);
      res.render("secrets.ejs",{secret : result.rows[0].secret});
    } catch (error) {
      console.log(error);
    }
    
    
  } else {
    res.redirect("/login");
  }
});


app.get("/submit",async(req,res)=>{
  if(req.isAuthenticated()){
    res.render("submit.ejs");
  }else{
    res.redirect("/login");
  }
})

app.get(
  "/auth/google",
  passport.authenticate("google", {
    scope: ["profile", "email"],
  })
);

app.get(
  "/auth/google/secrets",
  passport.authenticate("google", {
    successRedirect: "/secrets",
    failureRedirect: "/login",
  })
);

app.post(
  "/login",
  rateLimit(10),
  passport.authenticate("local", {
    successRedirect: "/secrets",
    failureRedirect: "/login",
  })
);

app.post("/register", rateLimit(5), async (req, res) => {
  const email = req.body.username;
  const password = req.body.password;

  if (!/^\\S+@\\S+\\.\\S+$/.test(email || "") || typeof password !== "string" || password.length < 8) {
    return res.status(400).send("Use a valid email and a password of at least 8 characters.");
  }

  try {
    const checkResult = await db.query("SELECT * FROM users WHERE email = $1", [
      email,
    ]);

    if (checkResult.rows.length > 0) {
      return res.redirect("/login");
    } else {
      const hash = await bcrypt.hash(password, saltRounds);
      const result = await db.query(
        "INSERT INTO users (email, password) VALUES ($1, $2) RETURNING *",
        [email, hash]
      );
      const user = result.rows[0];
      req.login(user, (loginError) => {
        if (loginError) return res.status(500).send("Unable to start session.");
        res.redirect("/secrets");
      });
    }
  } catch (err) {
    console.error("Registration failed:", err.message);
    res.status(500).send("Unable to register right now.");
  }
});



app.post("/submit",async(req,res)=>{
  if(req.isAuthenticated()){
  const email = req.user.email;
  const secret = typeof req.body.secret === "string" ? req.body.secret.trim() : "";
  if (!secret || secret.length > 2000) return res.status(400).send("Secret must be between 1 and 2000 characters.");
  await db.query("update users set secret = $1 where email = $2",[secret , email]);
  res.redirect("/secrets");
  }else{
    res.redirect("/login");
  }
});

passport.use(
  "local",
  new Strategy(async function verify(username, password, cb) {
    try {
      const result = await db.query("SELECT * FROM users WHERE email = $1 ", [
        username,
      ]);
      if (result.rows.length > 0) {
        const user = result.rows[0];
        const storedHashedPassword = user.password;
        bcrypt.compare(password, storedHashedPassword, (err, valid) => {
          if (err) {
            console.error("Error comparing passwords:", err);
            return cb(err);
          } else {
            if (valid) {
              return cb(null, user);
            } else {
              return cb(null, false);
            }
          }
        });
      } else {
        return cb("User not found");
      }
    } catch (err) {
      console.log(err);
    }
  })
);

passport.use(
  "google",
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: process.env.GOOGLE_CALLBACK_URL || "http://localhost:3000/auth/google/secrets",
      userProfileURL: "https://www.googleapis.com/oauth2/v3/userinfo",
    },
    async (accessToken, refreshToken, profile, cb) => {
      try {
        console.log(profile);
        const result = await db.query("SELECT * FROM users WHERE email = $1", [
          profile.email,
        ]);
        if (result.rows.length === 0) {
          const newUser = await db.query(
            "INSERT INTO users (email, password) VALUES ($1, $2)",
            [profile.email, "google"]
          );
          return cb(null, newUser.rows[0]);
        } else {
          return cb(null, result.rows[0]);
        }
      } catch (err) {
        return cb(err);
      }
    }
  )
);
passport.serializeUser((user, cb) => {
  cb(null, user.email);
});

passport.deserializeUser(async (email, cb) => {
  try {
    const result = await db.query("SELECT email, secret FROM users WHERE email = $1", [email]);
    cb(null, result.rows[0] || false);
  } catch (error) {
    cb(error);
  }
});

if (process.env.NODE_ENV !== "test") {
  app.listen(port, () => console.log(`Server running on port ${port}`));
}

export { app };
