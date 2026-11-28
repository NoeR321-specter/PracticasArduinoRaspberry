int pwm = 6;
int i = 0;
const int LEDR = 8;
const int LEDV = 9;
const int LEDA = 10;
int VR = 0, VA = 0, VV = 0;

void setup()
{
  pinMode(pwm, OUTPUT);
  pinMode(5, OUTPUT);
  pinMode(LEDR, OUTPUT);
  pinMode(LEDV, OUTPUT);
  pinMode(LEDA, OUTPUT);
}

void loop()
{
  // --- SECUENCIA ROJO (LEDR) ---
  digitalWrite(LEDA, LOW);
  digitalWrite(LEDV, LOW);
  digitalWrite(LEDR, HIGH);
  
  for (VR = 255; VR >= 0; VR--)
  {
    analogWrite(pwm, VR);
    analogWrite(5, 255 - VR);
    delay(5);
  }
  for (VR = 0; VR <= 255; VR++)
  {
    analogWrite(pwm, VR);
    analogWrite(5, 255 - VR);
    delay(5);
  }

  // --- SECUENCIA VERDE (LEDV) ---
  digitalWrite(LEDA, LOW);
  digitalWrite(LEDV, HIGH);
  digitalWrite(LEDR, LOW);
  
  for (VV = 255; VV >= 0; VV--)
  {
    analogWrite(pwm, VV);
    analogWrite(5, 255 - VV);
    delay(5);
  }
  for (VV = 0; VV <= 255; VV++)
  {
    analogWrite(pwm, VV);
    analogWrite(5, 255 - VV);
    delay(5);
  }

  // --- SECUENCIA AZUL (LEDA) ---
  digitalWrite(LEDA, HIGH);
  digitalWrite(LEDV, LOW);
  digitalWrite(LEDR, LOW);
  
  for (VA = 255; VA >= 0; VA--)
  {
    analogWrite(pwm, VA);
    analogWrite(5, 255 - VA);
    delay(5);
  }
  for (VA = 0; VA <= 255; VA++)
  {
    analogWrite(pwm, VA);
    analogWrite(5, 255 - VA);
    delay(5);
  }
}
