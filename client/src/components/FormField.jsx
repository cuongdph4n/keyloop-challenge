import { TextField } from "@mui/material";

const FormField = ({
  name,
  type = "text",
  value,
  onChange,
  variant = "outlined",
  ...rest
}) => (
  <div>
    <TextField
      id={name}
      label={name}
      variant={variant}
      type={type}
      name={name}
      value={value}
      onChange={onChange}
      {...rest}
    />
  </div>
);

export default FormField;
