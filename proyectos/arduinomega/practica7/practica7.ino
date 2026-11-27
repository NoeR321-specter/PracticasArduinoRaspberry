const int LED = 13;
const int BOTON = 8;
int EstadoBoton = 0;

void setup()
{
  pinMode(BOTON, INPUT_PULLUP);
  pinMode(LED, OUTPUT);
  Serial.begin(9600);
}

void loop()
{
  if (Serial.available())
  {
    char Caracter = Serial.read();
    
    if (Caracter == '1')
    {
      digitalWrite(LED, HIGH);
    }
    else if (Caracter == '0')
    {
      digitalWrite(LED, LOW);
    }
    else if (Caracter == '?')
    {
      EstadoBoton = digitalRead(BOTON);
      if (EstadoBoton == HIGH)
      {
        Serial.print("0");
      }
      else
      {
        Serial.print("1");
      }
    }
  }
}