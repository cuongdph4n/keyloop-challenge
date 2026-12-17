import { Button } from "@mui/material";
import FormField from "./FormField";

const Login = ({ loginData, onLogin, onChange }) => (
  <div>
    <h1>Sales Lead Management</h1>
    <h2>Salesperson login</h2>
    <form onSubmit={onLogin}>
      {["username", "password"].map((field) => (
        <FormField
          key={field}
          name={field}
          type={field === "password" ? "password" : "text"}
          value={loginData[field]}
          onChange={onChange}
          variant="standard"
        />
      ))}
      <Button variant="contained" type="submit" style={{ marginTop: 10 }}>
        login
      </Button>
    </form>
  </div>
);

export default Login;
