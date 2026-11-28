int MOTOR = 9;
int pinPot = A2;
int valorPot = 0;

void setup()
{
  pinMode(MOTOR, OUTPUT);
}

void loop()
{
  valorPot = analogRead(pinPot);
  valorPot = map(valorPot, 0, 1024, 0, 255);
  analogWrite(MOTOR, valorPot);
}