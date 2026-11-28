const int pwm1 = 6; // Primer LED en pin PWM 6
const int pwm2 = 5; // Segundo LED en pin PWM 5
int i = 0;

void setup()
{
  pinMode(pwm1, OUTPUT);
  pinMode(pwm2, OUTPUT);
}

void loop()
{
  // Incrementa el brillo del pin 6 mientras disminuye el del pin 5
  for (i = 0; i <= 255; i++)
  {
    analogWrite(pwm1, i);
    analogWrite(pwm2, 255 - i);
    delay(10);
  }
  
  // Disminuye el brillo del pin 6 mientras incrementa el del pin 5
  for (i = 255; i >= 0; i--)
  {
    analogWrite(pwm1, i);
    analogWrite(pwm2, 255 - i);
    delay(10);
  }
}
