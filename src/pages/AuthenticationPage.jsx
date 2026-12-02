import { Form, Link, useSearchParams, useActionData, useNavigation } from "react-router-dom";
import styles from "./AuthenticationPage.module.css"
import { useState } from "react";

export default function AuthenticationPage() {
    const navigation = useNavigation();
    const data = useActionData();

    const [password, setPassword] = useState("");

    const [searchParams] = useSearchParams();
    const isLogin = searchParams.get("mode") !== "signup";
    const isSubmitting = navigation.state === "submitting";

    return (
        <div className={styles.formContainer}>
            <h1 className={styles.formHeader}>{isLogin ? "Log In" : "Create New User"}</h1>
            <div className={styles.formControl}>

                {data?.errors && (
                    <ul>
                        {Object.values(data.errors).map((err, i) => (
                            <li key={i}>{err}</li>
                        ))}
                    </ul>
                )}

                {data?.error?.message && <p className={styles.error}>{data.error.message}</p>}

                <Form method="POST">

                    {!isLogin && (
                        <>
                            <div className={styles.formField}>
                                <label htmlFor="firstName">First Name</label>
                                <input id="firstName" type="text" name="firstName" required/>
                            </div>

                            <div className={styles.formField}>
                                <label htmlFor="lastName">Last Name</label>
                                <input id="lastName" type="text" name="lastName" required/>
                            </div>
                        </>
                    )}


                    <div className={styles.formField}>
                        <label htmlFor="email">Email Address</label>
                        <input id="email" type="email" name="email" required />
                    </div>

                    <div className={styles.formField}>
                        <label htmlFor="password">Password</label>
                        <input id="password" type="password" name="password" onChange={(e) => setPassword(e.target.value)} required />
                    </div>

                     {!isLogin && (
                        <p>Password must be at least 6 characters. Current length: {password.length}</p>
                    )}

                    {!isLogin && (
                        <div>

                            <label>Account Type</label>

                            <div>
                                <input type="radio" id="Student" defaultChecked name="role" value="Student"/>
                                <label htmlFor="Student">Student</label>
                            </div>

                            <div>
                                <input type="radio" id="Instructor" name="role"value="Instructor"/>
                                <label htmlFor="Instructor">Instructor</label>
                            </div>

                        </div>
                    )}

                    <div className={styles.buttonContainer}>

                        <Link className={styles.switchLink} to={`?mode=${isSubmitting ? "Submitting..." : isLogin ? "signup" : "login"}`}>
                            {isLogin ? "Need an account? Sign up." :
                                "Already have an account? Log in."}
                        </Link>

                        <button type="submit" disabled={!isLogin && password.length < 6 || isSubmitting}>{isLogin ? "Log In" : "Sign Up"}</button>

                    </div>

                </Form>
            </div>
        </div>
    );
}