int POT = A0;
int ValorPOT = 0;
const int ledPin = 13; // Puedes usar el LED integrado del Arduino o conectar uno aquí

void setup() 
{
  pinMode(ledPin, OUTPUT);
}

void loop() 
{
  // Lee el valor del potenciómetro (de 0 a 1023)
  ValorPOT = analogRead(POT);
  
  // Establece el "Set Point" en la mitad del rango (512)
  if (ValorPOT >= 512) 
  {
    digitalWrite(ledPin, HIGH); // Enciende si supera el umbral
  } 
  else 
  {
    digitalWrite(ledPin, LOW);  // Apaga si está por debajo del umbral
  }
}